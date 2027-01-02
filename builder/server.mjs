// The builder's server: holds the unfinished apps, lets Claude work on them, and sends every step to the phone.
// It has no key to the repository. Keeping an app is done by the phone, with files from here that this server has checked.
import { execFile } from 'node:child_process'
import { randomUUID, timingSafeEqual, createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { asked, claude, EFFORTS, MODELS, nameFor, PLAN, soFar } from './agent.mjs'
import { bundleFor, canBe, create, folderFor, list, ownOf, register, trialOf } from './apps.mjs'

const require = createRequire(import.meta.url)
const { WebSocketServer } = require('ws')
const { pack, packPages, CantPack } = require('./pack.cjs')
const run = promisify(execFile)
const same = (a, b) => timingSafeEqual(createHash('sha256').update(String(a)).digest(), createHash('sha256').update(String(b)).digest())
const FOLDER = /^[a-z]{2,24}$/
const TRIES = 3
const WHO = ['-c', 'user.name=Everything builder', '-c', 'user.email=builder@localhost']
/** Git's name for a folder with nothing in it. */
const EMPTY = '4b825dc642cb6eb9a060e54bf8d69288fbee4904'
/** What this server understands beyond the first version, so that the phone shows only what works. */
const CAN = ['photos', 'plan', 'model', 'mid', 'pages', 'trial']
/** A photo as it comes from the phone. What it is, is read from the photo itself. */
function photo(data) {
  const b = Buffer.from(String(data), 'base64'), is = (...n) => n.every((x, i) => b[i] === x)
  const type = is(0xff, 0xd8, 0xff) ? 'image/jpeg' : is(0x89, 0x50, 0x4e, 0x47) ? 'image/png' : null
  if (!type) throw new Error("That photo can't be read. Try another one.")
  if (b.length > 5 * 1024 * 1024) throw new Error('That photo is too big.')
  return { type, data: b.toString('base64') }
}

/**
 * `repo` is a checkout with its packages installed. `home` is where the unfinished apps go.
 * `agent` starts Claude, or a stand-in for tests.
 */
export function builder({ repo, home, key, port = 8010, host = '0.0.0.0', agent = claude, naming = nameFor, from = 'origin/main', fetchFirst = true, idle = 15 * 60_000 }) {
  mkdirSync(join(home, 'apps'), { recursive: true })
  const git = async (cwd, ...args) => (await run('git', [...WHO, ...args], { cwd, maxBuffer: 1 << 26 })).stdout.trim()
  const people = new Set(), open = new Map(), working = new Set()
  const tellApps = () => { for (const p of people) p.send(apps(p)) }
  const tell = (folder, m) => { for (const p of people) if (!folder || p.folder === folder) p.send(m) }

  /** A copy of the code for one app, on a branch of its own. */
  async function workplace(folder) {
    const dir = join(home, 'work', folder)
    if (!existsSync(dir)) {
      if (fetchFirst) await git(repo, 'fetch', '-q', 'origin', 'main').catch(() => {})
      await git(repo, 'worktree', 'prune')
      const known = await git(repo, 'branch', '--list', `draft/${folder}`)
      await git(repo, 'worktree', 'add', '-q', ...(known ? [dir, `draft/${folder}`] : ['-b', `draft/${folder}`, dir, from]))
    }
    if (!existsSync(join(dir, 'node_modules'))) symlinkSync(join(repo, 'node_modules'), join(dir, 'node_modules'))
    return dir
  }

  /** Gives an app that was begun earlier the newest of everything around it, such as what the iPhone can do by now. Its own files stay as they are. */
  async function refresh(folder, dir) {
    const now = await git(repo, 'rev-parse', from), not = (...all) => all.map((p) => `:(exclude)${p}`)
    const around = ['.', ...not(...ownOf(dir, folder))], lists = ['src/apps/index.ts', 'src/apps/rules.ts', 'supabase/functions/everything/index.ts']
    const changed = await git(dir, 'diff', '--name-status', '--no-renames', 'HEAD', now, '--', ...around, ...not(...lists))
    if (!changed) return
    await git(dir, 'checkout', now, '--', ...around)
    for (const [how, path] of changed.split('\n').map((l) => l.split('\t'))) if (how === 'D') await git(dir, 'rm', '-q', '-f', '--ignore-unmatch', '--', path)
    // Without a readable app.json it has no name yet. It gets on the lists once it does.
    try { register(dir, folder) } catch { /* See rename(). */ }
    await git(dir, 'add', '--', ...lists)
    await git(dir, 'commit', '-q', '--allow-empty', '-m', 'The newest of everything around it')
  }

  const photosOf = (folder, { id, photos = 0 }) => Array.from({ length: photos }, (_, n) => join(home, 'photos', folder, `${id}-${n}`)).filter((f) => existsSync(f)).map((f) => photo(readFileSync(f).toString('base64')))

  /** Another app that goes by this name, finished or not. Everything's own is taken too. */
  function named(name, but) {
    const all = [[repo, readdirSync(join(repo, 'src/apps'))], ...(existsSync(join(home, 'work')) ? readdirSync(join(home, 'work')).map((f) => [join(home, 'work', f), [f]]) : [])]
    return ['Everything', 'Ask', ...all.flatMap(([root, folders]) => folders.filter((f) => f !== but).flatMap((f) => {
      try { return [JSON.parse(readFileSync(join(root, 'src/apps', f, 'app.json'), 'utf8')).name] } catch { return [] }
    }))].some((n) => folderFor(n) === folderFor(name))
  }

  class App {
    constructor(folder, dir) {
      Object.assign(this, { folder, dir, file: join(home, 'apps', `${folder}.json`), draft: null, busy: '', worker: null, tries: 0, /** Why the files don't fit together. */ bad: null, /** What the phone said about the newest draft. */ failed: null, waiting: null, used: Date.now(), /** What Claude did since it last said something. */ steps: [], /** What it is saying right now. */ part: '', since: 0, /** Why a page can't be shown. */ badPage: null, /** What the phone said about a page while Claude was at work. */ failedPage: null, /** Pages drawn since you last said something. */ drawn: new Set(), /** How often each page was sent back to be fixed. */ again: {} })
      this.pagesFile = join(home, 'pages', `${folder}.json`)
      this.pages = existsSync(this.pagesFile) ? JSON.parse(readFileSync(this.pagesFile, 'utf8')) : {}
      this.saved = existsSync(this.file) ? JSON.parse(readFileSync(this.file, 'utf8')) : { chat: [], versions: [], at: null, session: randomUUID(), started: false }
      this.name = JSON.parse(readFileSync(join(dir, 'src/apps', folder, 'app.json'), 'utf8')).name
      this.trial = trialOf(dir, folder)
      this.own = ownOf(dir, folder)
    }
    save() {
      writeFileSync(`${this.file}.new`, JSON.stringify(this.saved))
      renameSync(`${this.file}.new`, this.file)
    }
    say(who, words, more) {
      const entry = { id: (this.saved.chat.at(-1)?.id ?? 0) + 1, who, at: Date.now(), ...(who === 'claude' ? asked(words, this.name) : { text: words }), ...(who === 'claude' && this.steps.length && { steps: this.steps }), ...more }
      if (who === 'claude') { this.steps = []; this.part = '' }
      this.saved.chat = [...this.saved.chat, entry].slice(-400)
      this.save()
      if (this.saved.chat.length === 400) for (const n of [0, 1, 2, 3]) rmSync(join(home, 'photos', this.folder, `${this.saved.chat[0].id - 1}-${n}`), { force: true })
      tell(this.folder, { type: 'chat', folder: this.folder, entry })
      return entry
    }
    /** One more thing Claude does. */
    step(what) {
      this.set(what)
      if (this.steps.at(-1) === what) return
      this.steps = [...this.steps, what].slice(-60)
      tell(this.folder, { type: 'steps', folder: this.folder, steps: this.steps })
    }
    /** What Claude is saying, a few times a second. */
    says(text) {
      this.part = soFar(text)
      this.saying ??= setTimeout(() => { this.saying = null; if (this.part) tell(this.folder, { type: 'part', folder: this.folder, text: this.part }) }, 120)
    }
    /** What you said while Claude was at work is waiting until Claude reads it. Without `words`, all of it was read. */
    heard(words) {
      for (const e of this.saved.chat) if (e.waiting && (!words || words.endsWith(e.text))) {
        delete e.waiting
        this.save()
        tell(this.folder, { type: 'heard', folder: this.folder, id: e.id })
        if (words) return
      }
    }
    /** Claude goes on after it was done, so it is on to what was waiting. */
    goesOn() { if (this.over) { this.over = false; this.heard() } }
    set(busy) {
      if (busy === this.busy) return
      if (!this.busy) this.since = Date.now()
      this.busy = busy
      if (!busy) { this.steps = []; this.part = '' }
      if (busy) working.add(this.folder); else working.delete(this.folder)
      tell(this.folder, { type: 'busy', folder: this.folder, busy, ...(busy && { going: Date.now() - this.since }) })
    }
    state() {
      return { type: 'app', folder: this.folder, name: this.name, chat: this.saved.chat, versions: this.saved.versions, at: this.saved.at, busy: this.busy, draft: this.draft, steps: this.steps, part: this.part, pages: this.drawings(), going: this.busy ? Date.now() - this.since : 0, full: this.saved.full ?? 0 }
    }
    /** Claude may change the app's name, but not the lists that have it too. They follow here, and so does the phone. */
    rename() {
      const file = join(this.dir, 'src/apps', this.folder, 'app.json')
      let about
      // Halfway through a change it may not be readable.
      try { about = JSON.parse(readFileSync(file, 'utf8')) } catch { return }
      if (typeof about.name !== 'string' || folderFor(about.name).length < 2) throw new CantPack('The name in app.json needs at least two letters.')
      if (named(about.name, this.folder)) throw new CantPack(`The name "${about.name}" in app.json is taken. Use another one.`)
      // Once it is kept, its bundle ID stays, because Apple knows the app by it.
      if (about.bundleIdentifier !== bundleFor(about.name) && !existsSync(join(repo, 'src/apps', this.folder))) writeFileSync(file, `${JSON.stringify({ ...about, bundleIdentifier: bundleFor(about.name) }, null, 2)}\n`)
      register(this.dir, this.folder)
      if (about.name === this.name) return
      this.name = about.name
      tell(this.folder, this.state())
      tellApps()
    }
    /** The pages Claude drew, the newest set first. A set is what came of one thing you said. */
    drawings() { return Object.entries(this.pages).map(([id, p]) => ({ id, ...p })).sort((a, b) => b.set - a.set || a.id.localeCompare(b.id, 'en', { numeric: true })) }
    /** Sends the pages when one of them changed. */
    showPages() {
      const { pages, bad } = packPages(this.dir, this.folder, this.pages), had = this.pages
      this.badPage = bad[0] ?? null
      const fresh = Object.keys(pages).filter((id) => pages[id] !== had[id])
      if (!fresh.length && Object.keys(had).length === Object.keys(pages).length) return
      const asked = this.saved.chat.findLast((e) => e.who === 'you' && !e.waiting)
      for (const id of fresh) {
        const { set = asked?.id ?? 0, what = (asked?.text ?? '').replace(/\s+/g, ' ').slice(0, 80), at = Date.now() } = had[id] ?? {}
        Object.assign(pages[id], { set, what, at })
        this.drawn.add(id)
      }
      this.pages = pages
      mkdirSync(join(home, 'pages'), { recursive: true })
      writeFileSync(`${this.pagesFile}.new`, JSON.stringify(pages))
      renameSync(`${this.pagesFile}.new`, this.pagesFile)
      tell(this.folder, { type: 'pages', folder: this.folder, pages: this.drawings() })
    }
    /** Where you were when you said something, for Claude. */
    where({ page }) {
      if (page === undefined) return ''
      const p = Object.hasOwn(this.pages, page) && this.pages[page]
      return p ? `(Dennis is looking at the page "${p.title}", src/apps/${this.folder}/pages/${page}.tsx, and not at the app.)\n\n` : '(Dennis is looking at the Pages tab, and not at the app.)\n\n'
    }
    /** Sends what the files say now. Halfway through a change they may not fit together, and then the last one stays. */
    show() {
      clearTimeout(this.waiting)
      this.showPages()
      try {
        this.rename()
        const packed = pack(this.dir, this.folder), text = JSON.stringify(packed)
        this.bad = null
        if (text === this.last) return
        this.failed = null
        this.last = text
        this.draft = { id: createHash('sha256').update(text).digest('hex').slice(0, 16), ...packed }
        tell(this.folder, { type: 'draft', folder: this.folder, draft: this.draft })
      } catch (e) {
        if (!(e instanceof CantPack)) throw e
        this.bad = e.message
      }
    }
    soon() {
      clearTimeout(this.waiting)
      this.waiting = setTimeout(() => this.show(), 250)
    }
    /** Has Claude there, listening. Its conversation can be reached from the Claude app from then on. */
    wake() {
      this.woken = Date.now()
      const { model, effort, sees } = this.saved, how = `${model} ${effort} ${sees}`
      // Another model, or a phone that can show more, starts with the next thing you say. The conversation goes along.
      if (this.worker && !this.busy && this.how !== how) { this.worker.stop(); this.worker = null }
      if (!this.worker) this.how = how
      this.worker ??= agent({ cwd: this.dir, folder: this.folder, name: this.name, session: this.saved.session, resume: this.saved.started, model, effort, trial: this.trial, pages: sees ? this.drawings().slice(0, 40).map((d) => `pages/${d.id}.tsx (${d.title})`) : null }, {
        say: (t) => { this.goesOn(); this.began(); this.say('claude', t) },
        doing: (t) => { this.goesOn(); this.began(); this.step(t) },
        part: (t) => { this.goesOn(); this.says(t) },
        full: (share) => { this.saved.full = share; tell(this.folder, { type: 'full', folder: this.folder, full: share }) },
        heard: (t) => this.heard(t),
        typed: (t) => { this.over = false; this.tries = 0; this.used = Date.now(); this.say('you', t || 'A photo, from the Claude app.'); this.set('Thinking') },
        saved: () => this.soon(),
        end: ({ ok, text }) => void this.ended(ok, text).catch((e) => this.trouble(e)),
        gone: (why) => {
          this.worker = null
          if (this.busy) this.trouble(new Error(why || 'Claude stopped.'))
        },
      })
    }
    work(text, photos = []) {
      this.used = Date.now()
      this.wake()
      this.set('Thinking')
      this.over = false
      this.worker.say(text, photos)
    }
    /** Passes on what you said, with what else Claude has to know. */
    ask(text, photos) {
      this.tries = 0
      this.again = {}
      if (!this.busy) this.drawn.clear()
      const before = this.told ? `${this.told}\n\n` : ''
      this.told = ''
      this.work(before + text, photos)
    }
    /** From here on the conversation exists, also when you stop it before it is done. */
    began() { if (!this.saved.started) { this.saved.started = true; this.save() } }
    /** Something Claude has to know with the next thing you say. */
    tell(what) { this.told = [this.told, what].filter(Boolean).join('\n\n') }
    /** What it had said until now stays in the chat. Steps without words are for the note that comes next. */
    leave() {
      if (this.part) this.say('claude', this.part)
      return this.steps.length ? { steps: this.steps } : {}
    }
    /** A conversation that ended before its first answer can't be picked up, and its name is taken. */
    renew() {
      if (this.saved.started) return
      this.saved.session = randomUUID()
      this.save()
      const first = this.saved.chat.findLast((e) => e.who === 'you' && !e.waiting)
      if (first) this.tell(`Before this, Dennis said: "${first.text}". You were stopped before you answered.`)
    }
    /** What you said that Claude hasn't read, with its photos. */
    unread() {
      const all = this.saved.chat.filter((e) => e.waiting)
      return { text: all.map((e) => this.where(e) + e.text).join('\n\n'), photos: all.flatMap((e) => photosOf(this.folder, e)) }
    }
    trouble(e) {
      const { text } = this.unread()
      if (text) this.tell(`Dennis also said this, and you haven't read it yet: "${text}"`)
      const rest = this.leave()
      this.renew()
      this.heard()
      this.set('')
      this.say('note', `That didn't work: ${String(e.message).slice(0, 300)}`, { again: true, ...rest })
    }
    async ended(ok, text) {
      this.began()
      this.used = Date.now()
      this.over = true
      if (!ok) return this.trouble(new Error(text || 'Claude stopped early.'))
      const said = this.saved.chat.findLast((e) => e.who === 'claude'), asked = this.saved.chat.findLast((e) => e.who === 'you' && !e.waiting), answer = said && said.id > (asked?.id ?? 0) ? said : null
      this.show()
      // The phone gets a moment to say whether it works there.
      if (!this.bad) await new Promise((r) => setTimeout(r, people.size ? 1200 : 0))
      const bad = this.bad ?? this.failed
      const late = this.failedPage, badPage = this.badPage ?? (late && this.pages[late.page]?.rev === late.rev ? late.why : null)
      this.failedPage = null
      if (!bad && badPage && this.tries++ < TRIES) return this.work(`A page in pages/ can't be shown: ${badPage}\nFix the cause.`)
      if (bad) {
        if (this.tries++ < TRIES) return this.work(`The app on the phone failed: ${bad}\nFix the cause. Dennis still sees the last version that worked.`)
        this.set('')
        this.tries = 0
        return this.say('note', "The newest version doesn't work yet, so you still see the last one that did. Tell Claude what to try, or go back.")
      }
      this.tries = 0
      await this.keepVersion(answer)
      const shows = [...this.drawn].filter((id) => this.pages[id])
      this.drawn.clear()
      const teller = shows.length && this.saved.chat.findLast((e) => e.who === 'claude')
      if (teller) {
        teller.shows = shows
        this.save()
        tell(this.folder, { type: 'showed', folder: this.folder, id: teller.id, shows })
      }
      if (badPage) this.say('note', "One of the pages can't be shown yet. Tell Claude what to try.")
      // What you said in the meantime comes next.
      if (this.saved.chat.some((e) => e.waiting)) {
        this.set('Thinking')
        // If nothing comes, Claude had read it along the way.
        setTimeout(() => { if (this.over) { this.heard(); this.set('') } }, 20_000).unref()
      } else if (this.over) this.set('')
    }
    /** An earlier version's code, only to look at. */
    async look(id) {
      const v = this.saved.versions.find((x) => x.id === id), mine = `src/apps/${this.folder}`
      if (!v) throw new Error('That version is gone.')
      const root = mkdtempSync(join(tmpdir(), 'look-'))
      try {
        for (const f of (await git(this.dir, 'ls-tree', '-r', '--name-only', id, '--', mine)).split('\n').filter(Boolean)) {
          mkdirSync(dirname(join(root, f)), { recursive: true })
          writeFileSync(join(root, f), (await run('git', ['show', `${id}:${f}`], { cwd: this.dir, maxBuffer: 1 << 26 })).stdout)
        }
        symlinkSync(join(this.dir, 'src/kit'), join(root, 'src/kit'))
        symlinkSync(join(repo, 'node_modules'), join(root, 'node_modules'))
        const packed = pack(root, this.folder)
        return { id: createHash('sha256').update(JSON.stringify(packed)).digest('hex').slice(0, 16), ...packed }
      } finally { rmSync(root, { recursive: true, force: true }) }
    }
    async keepVersion(answer) {
      await git(this.dir, 'add', '-A', ...this.own, 'src/apps/index.ts', 'src/apps/rules.ts')
      if (!(await git(this.dir, 'diff', '--cached', '--name-only'))) return
      const wish = this.saved.chat.filter((c) => c.who === 'you').at(-1)?.text ?? 'First version'
      await git(this.dir, 'commit', '-q', '-m', `Draft of ${this.name}`)
      const from = this.saved.at
      this.saved.at = await git(this.dir, 'rev-parse', 'HEAD')
      this.saved.versions = [...this.saved.versions, { id: this.saved.at, what: wish.replace(/\s+/g, ' ').slice(0, 80), at: Date.now(), ...(from ? { from } : { empty: true }), ...(this.saved.base && { base: this.saved.base }) }].slice(-100)
      // The answer it came with leads to it.
      const last = this.saved.chat.find((e) => e.id === answer?.id)
      if (last) {
        last.made = this.saved.at
        tell(this.folder, { type: 'made', folder: this.folder, id: last.id, made: last.made })
      }
      this.save()
      tell(this.folder, { type: 'versions', folder: this.folder, versions: this.saved.versions, at: this.saved.at })
      tellApps() // Its icon may be another one now.
    }
    /** Puts an earlier version's files back. The later ones stay in the list. */
    async back(id) {
      const v = this.saved.versions.find((x) => x.id === id)
      if (!v) throw new Error('That version is gone.')
      const { text } = this.unread()
      const rest = this.stop()
      // Pages aren't part of a version, so they stay.
      for (const f of readdirSync(join(this.dir, 'src/apps', this.folder))) if (f !== 'pages') rmSync(join(this.dir, 'src/apps', this.folder, f), { recursive: true, force: true })
      if (this.trial) for (const f of this.own.slice(1)) rmSync(join(this.dir, f), { recursive: true, force: true })
      await git(this.dir, 'checkout', id, '--', ...this.own)
      await git(this.dir, 'add', '-A', ...this.own)
      // The name it had then may belong to another app by now. Then it keeps the one it has.
      const file = join(this.dir, 'src/apps', this.folder, 'app.json'), about = JSON.parse(readFileSync(file, 'utf8'))
      if (named(about.name, this.folder)) writeFileSync(file, `${JSON.stringify({ ...about, name: this.name }, null, 2)}\n`)
      await git(this.dir, 'commit', '-q', '--allow-empty', '-m', `Back to an earlier ${this.name}`)
      this.saved.at = id
      // What others changed since that version comes back in right away, or keeping this one would undo it.
      if (this.trial) { this.saved.base = v.base ?? this.saved.base; await this.bring() }
      else {
        delete this.saved.told
        for (const later of this.saved.versions.slice(this.saved.versions.indexOf(v) + 1).filter((x) => x.was)) if (!(await this.mix(later.was, later.base))) {
          // It doesn't fit here, so it is still owed when this is kept.
          this.saved.base = later.was
          break
        }
      }
      this.save()
      this.tell(`Dennis went back to an earlier version, "${v.what}". Read the files again before you change anything.${text ? ` Before that, Dennis said this and you haven't read it: "${text}"` : ''}`)
      this.show()
      tell(this.folder, { type: 'versions', folder: this.folder, versions: this.saved.versions, at: this.saved.at })
      this.say('note', `Back to: ${v.what}`, rest)
    }
    stop() {
      const rest = this.leave()
      if (this.worker) this.renew()
      this.worker?.stop()
      this.worker = null
      this.woken = 0
      this.heard()
      this.set('')
      return rest
    }
    /** This app's files at some moment, by their content. Pages are never on `main`. */
    async files(at) {
      return (await git(this.dir, 'ls-tree', '-r', at, '--', ...this.own).catch(() => '')).split('\n').filter((l) => !l.includes(`src/apps/${this.folder}/pages/`)).join('\n')
    }
    /** What is on `main` that this app goes on from: the newest that is the same as one of its versions. Null when there is none. */
    async goesOnFrom(now) {
      if (this.trial) return this.saved.base ?? git(this.dir, 'merge-base', 'HEAD', now)
      // Claude was shown what changed there, and made a version since.
      if (this.saved.told && this.saved.told.at !== this.saved.at) {
        this.saved.base = this.saved.told.main
        delete this.saved.told
      }
      const mine = new Set(await Promise.all([...this.saved.versions.map((v) => v.id), 'HEAD'].map((id) => this.files(id)))), { base } = this.saved
      mine.delete('')
      for (const at of (await git(repo, 'log', '--format=%H', base ? `${base}..${now}` : now, '--', ...this.own)).split('\n').filter(Boolean)) if (mine.has(await this.files(at))) return at
      if (base) return base
      const began = await git(this.dir, 'merge-base', 'HEAD', now)
      return (await this.files(began)) ? began : null
    }
    /** A commit with this app's files from another one, and everything around it as it is here. So only this app's files can be in the way of each other. */
    async alone(at) {
      const env = { ...process.env, GIT_INDEX_FILE: join(home, 'apps', `${this.folder}.index`) }, g = (...args) => run('git', args, { cwd: this.dir, env }).then((x) => x.stdout.trim())
      await g('read-tree', 'HEAD')
      await g('rm', '-r', '-q', '--cached', '--ignore-unmatch', '--', ...this.own)
      for (const p of this.own) if (await g('ls-tree', at, p)) await g('read-tree', `--prefix=${p}/`, `${at}:${p}`)
      return g(...WHO, 'commit-tree', await g('write-tree'), '-m', 'To compare')
    }
    /**
     * Brings in what was changed in this app somewhere else, such as by a Claude that works in the repository. Otherwise keeping it
     * would undo that. False when both changed the same lines.
     */
    async bring() {
      const now = await git(repo, 'rev-parse', from)
      // One that was never kept is only here.
      if (!this.trial && !(await this.files(now))) return true
      const base = await this.goesOnFrom(now)
      if (!base) return (await this.files('HEAD')) === (await this.files(now))
      if (base !== now && (await git(repo, 'diff', '--name-only', base, now, '--', ...this.own))) {
        // Something half done is never touched.
        if (await git(this.dir, 'status', '--porcelain', '--', ...this.own)) return false
        if (!(await this.mix(base, now))) return false
      }
      this.saved.base = now
      this.save()
      return true
    }
    /** Makes the changes between two moments on `main` here too. False when they don't fit. */
    async mix(base, now) {
      const [was, is] = this.trial ? [base, now] : [await this.alone(base), await this.alone(now)]
      const tree = await git(this.dir, 'merge-tree', '--write-tree', '--no-messages', `--merge-base=${was}`, 'HEAD', is).catch(() => null)
      if (!tree) return false
      if ((await git(this.dir, 'rev-parse', 'HEAD^{tree}')) !== tree) {
        await git(this.dir, 'rm', '-r', '-q', '--', ...this.own)
        await git(this.dir, 'checkout', tree, '--', ...this.own)
        await git(this.dir, 'commit', '-q', '--allow-empty', '-m', 'What changed somewhere else')
        // Going back to the newest version has to keep it.
        const at = await git(this.dir, 'rev-parse', 'HEAD')
        if (this.saved.at) this.saved.versions = [...this.saved.versions, { id: at, what: 'Changes made outside the Builder', at: Date.now(), from: this.saved.at, base: now, was: base }].slice(-100)
        if (this.saved.at) this.saved.at = at
        this.tell(`Some of this app was changed outside the Builder and is in your files now. Read a file again before you change it.`)
      }
      return true
    }
    /** The files to keep, on top of the newest code. With `quick`, GitHub does the checks. Without, they come first, because an older phone puts the files on main itself. */
    async finished(quick) {
      if (fetchFirst) await git(repo, 'fetch', '-q', 'origin', 'main')
      const base = await git(repo, 'rev-parse', from), dir = join(home, 'keep', this.folder), mine = this.own
      await refresh(this.folder, this.dir)
      const before = this.saved.at
      if (!(await this.bring())) {
        if (this.trial) throw new Error('This app was changed somewhere else in the same places. Ask Claude in the project to bring the two together.')
        // Claude here knows what Dennis wanted with these lines, so it brings the two together.
        const since = await this.goesOnFrom(base), what = await git(repo, 'diff', ...(since ? [since, base] : [EMPTY, base]), '--', ...mine)
        this.saved.told = { main: base, at: this.saved.at }
        this.save()
        throw Object.assign(new Error(`This app was also changed outside the Builder, in the same places. Make these changes in your files too, and keep what Dennis asked for here:\n${what.slice(0, 60_000)}`), { checks: true })
      }
      if (this.trial || this.saved.at !== before) {
        this.show()
        tell(this.folder, { type: 'versions', folder: this.folder, versions: this.saved.versions, at: this.saved.at })
      }
      await git(repo, 'worktree', 'remove', '--force', dir).catch(() => {})
      rmSync(dir, { recursive: true, force: true })
      await git(repo, 'worktree', 'prune')
      await git(repo, 'worktree', 'add', '-q', '--detach', dir, base)
      try {
        symlinkSync(join(repo, 'node_modules'), join(dir, 'node_modules'))
        for (const m of mine) {
          rmSync(join(dir, m), { recursive: true, force: true })
          cpSync(join(this.dir, m), join(dir, m), { recursive: true, filter: (f) => f !== join(this.dir, mine[0], 'pages') })
        }
        // These stay as they are, whatever happened here.
        if (this.trial) await git(dir, 'checkout', base, '--', ...this.trial.held)
        register(dir, this.folder)
        const step = (cmd, ...args) => run(cmd, args, { cwd: dir, maxBuffer: 1 << 26, env: { ...process.env, CI: '1' } }).catch((e) => {
          throw Object.assign(new Error(String(`${e.stdout ?? ''}${e.stderr ?? ''}` || e.message).replaceAll(`${dir}/`, '').trim().slice(-3000)), { checks: true })
        })
        if (!quick) await Promise.all([step('npx', 'tsc', '--noEmit'), step('npx', 'vitest', 'run')])
        await step('npm', 'run', '-s', 'server')
        await git(dir, 'add', '-A', 'src', 'supabase', ...(this.trial ? ['.maestro'] : []))
        const changed = (await git(dir, 'diff', '--cached', '--name-status', '--no-renames')).split('\n').filter(Boolean).map((l) => l.split('\t'))
        return { base, at: this.saved.at, files: changed.map(([how, path]) => ({ path, text: how === 'D' ? null : readFileSync(join(dir, path), 'utf8') })) }
      } finally {
        await git(repo, 'worktree', 'remove', '--force', dir).catch(() => {})
      }
    }
  }

  const get = async (folder) => {
    // One that was thrown away must not come back because something still asks about it.
    if (!FOLDER.test(folder) || ![join(home, 'work', folder), join(repo, 'src/apps', folder)].some((d) => existsSync(d))) throw new Error('There is no such app.')
    if (!open.has(folder)) open.set(folder, workplace(folder).then(async (dir) => {
      if (!existsSync(join(dir, 'src/apps', folder, 'Page.tsx')) && !trialOf(dir, folder)) throw new Error('The builder can only open apps that are all in one page.')
      await refresh(folder, dir)
      const app = new App(folder, dir)
      await app.bring()
      app.show()
      // A finished app starts with how it is now, so there is a way back.
      if (!app.saved.versions.length && (await git(dir, 'ls-tree', 'HEAD', `src/apps/${folder}`))) {
        app.saved.at = await git(dir, 'rev-parse', 'HEAD')
        app.saved.versions = [{ id: app.saved.at, what: 'The finished app', at: Date.now(), ...(app.saved.base && { base: app.saved.base }) }]
        app.save()
      }
      return app
    }).catch((e) => { open.delete(folder); throw e }))
    return open.get(folder)
  }
  let fetched = 0
  /** Gives an app you come back to what changed around it since, such as what another app offers by now. Never while Claude is at work on it. */
  async function catchUp(app) {
    if (fetchFirst && Date.now() - fetched > 60_000) {
      fetched = Date.now()
      await git(repo, 'fetch', '-q', 'origin', 'main').catch(() => {})
    }
    if (app.busy || app.keeping || app.catching) return
    app.catching = refresh(app.folder, app.dir).then(async () => {
      const at = app.saved.at
      await app.bring()
      app.show()
      if (app.saved.at !== at) tell(app.folder, { type: 'versions', folder: app.folder, versions: app.saved.versions, at: app.saved.at })
    }).catch((e) => console.log(`${app.folder} stays as it was: ${String(e.message).slice(0, 300)}`)).finally(() => { app.catching = null })
  }
  /** Finished apps the builder can open, and the ones only it has. */
  const apps = (p) => {
    const work = join(home, 'work'), drafts = existsSync(work) ? readdirSync(work).filter((f) => existsSync(join(work, f, 'src/apps', f, 'app.json'))) : []
    const card = (root, f) => { const { name, symbol, color } = JSON.parse(readFileSync(join(root, 'src/apps', f, 'app.json'), 'utf8')); return { folder: f, name, symbol, color } }
    // A phone that doesn't know about made-up data never hears of these.
    const done = list(repo), fits = (a) => p?.can.includes('trial') || !(a.trial ?? trialOf(repo, a.folder))
    return { type: 'apps', can: CAN, apps: [...drafts.map((f) => ({ ...card(join(work, f), f), draft: true })), ...done.filter((a) => !drafts.includes(a.folder)).map((a) => ({ ...a, draft: false }))].filter(fits).map(({ trial: _, ...a }) => a) }
  }

  /** Makes a new app, and tells Claude what it should be. */
  const begin = async (p, { name, wish, ...how }) => {
    for (const f of how.photos ?? []) photo(f)
    const some = how.photos?.length > 0, asked = String(name ?? '').trim().slice(0, 40), words = String(wish ?? '').trim()
    const free = (n) => canBe(n) && !named(n) && ![join(home, 'work', folderFor(n)), join(repo, 'src/apps', folderFor(n))].some((d) => existsSync(d))
    // A name nobody chose must never be in the way, so the next one that is free will do.
    const text = asked || [words && (await naming(words).catch(() => '')), words.split(/\s+/).slice(0, 2).join(' '), 'New app', 'Another app', 'One more app', 'Next app', 'Fresh app'].find((n) => n && free(n)) || '', folder = folderFor(text)
    if (folder.length < 2) throw new Error('Give it a name with at least two letters.')
    if (!canBe(text)) throw new Error(`An app can't be called ${text}. Try another name.`)
    if (!free(text)) throw new Error(`There already is an app called ${text}.`)
    const dir = await workplace(folder)
    try { create(dir, text) } catch (e) {
      await git(repo, 'worktree', 'remove', '--force', dir)
      await git(repo, 'branch', '-D', `draft/${folder}`)
      throw e
    }
    const app = await get(folder)
    await app.keepVersion()
    p.folder = folder
    p.send(app.state())
    tellApps()
    if (String(wish ?? '').trim() || some) await does.say(p, { ...how, folder, text: wish })
    return folder
  }

  const making = new Map()
  const does = {
    apps: (p) => p.send(apps(p)),
    async open(p, { folder }) {
      if (!p.can.includes('trial') && FOLDER.test(folder) && trialOf(repo, folder)) throw new Error('Everything on this iPhone is too old to change that app. Close it and open it again.')
      const app = await get(folder)
      p.folder = folder
      p.send(app.state())
      void catchUp(app)
    },
    close(p) { p.folder = null },
    /** A phone that lost its connection asks again, and gets the app it asked for the first time. */
    async new(p, { mid, ...m }) {
      if (!mid) return begin(p, m)
      const known = making.get(mid)
      if (known) {
        const folder = await known
        p.folder = folder
        return p.send((await get(folder)).state())
      }
      const made = begin(p, m)
      making.set(mid, made)
      setTimeout(() => making.delete(mid), 60 * 60_000).unref()
      await made.catch((e) => { making.delete(mid); throw e })
    },
    async say(_, { folder, text, photos: sent, plan, model, effort, mid, page, sees }) {
      const app = await get(folder), photos = (Array.isArray(sent) ? sent : []).slice(0, 4).map(photo), words = String(text ?? '').trim().slice(0, 8000) || (photos.length ? 'Have a look at this.' : '')
      await app.catching
      // A phone that lost its connection says it again, because it can't know.
      if (!words || (mid && app.saved.chat.some((e) => e.mid === mid))) return
      if (model !== undefined) app.saved.model = MODELS.includes(model) ? model : undefined
      if (effort !== undefined) app.saved.effort = EFFORTS.includes(effort) ? effort : undefined
      if (sees) app.saved.sees = true
      const at = typeof page === 'string' ? { page, ...(Object.hasOwn(app.pages, page) && { about: app.pages[page].title }) } : {}
      const said = app.say('you', words, { ...at, ...(mid && { mid: String(mid).slice(0, 40) }), ...(app.busy && { waiting: true }), ...(plan && { plan: true }), ...(photos.length && { photos: photos.length }) })
      if (photos.length) mkdirSync(join(home, 'photos', folder), { recursive: true })
      photos.forEach((f, i) => writeFileSync(join(home, 'photos', folder, `${said.id}-${i}`), Buffer.from(f.data, 'base64')))
      app.ask((plan ? `${PLAN(app.saved.sees)}\n\n` : '') + app.where(at) + words, photos)
    },
    /** A photo you sent before. */
    async photo(p, { folder, id, n }) {
      await get(folder)
      const file = join(home, 'photos', folder, `${Number(id)}-${Number(n)}`)
      if (existsSync(file)) p.send({ type: 'photo', folder, id, n, data: readFileSync(file).toString('base64') })
    },
    async stop(_, { folder }) {
      const app = await get(folder), next = app.unread()
      const rest = app.stop()
      // What was waiting is what you want now.
      if (!next.text) return void app.say('note', 'Stopped.', { again: true, ...rest })
      app.say('note', 'Stopped. Now the next thing you said.', rest)
      app.ask(next.text, next.photos)
    },
    /** Does the last thing you said once more. */
    async again(_, { folder }) {
      const app = await get(folder), last = app.saved.chat.findLast((e) => e.who === 'you')
      if (app.busy || !last) return
      app.ask(`This stopped early. Go on with it, or begin if nothing is there yet:\n${last.plan ? `${PLAN(app.saved.sees)}\n\n` : ''}${app.where(last)}${last.text}`, photosOf(folder, last))
    },
    async look(p, { folder, id }) { p.send({ type: 'look', folder, id, draft: await (await get(folder)).look(id) }) },
    async back(_, { folder, id }) { await (await get(folder)).back(id) },
    /** The phone found something wrong with a draft. */
    async failed(_, { folder, id, message, page }) {
      const app = await get(folder)
      if (page !== undefined) {
        const p = Object.hasOwn(app.pages, page) && app.pages[page]
        if (!p || p.rev !== id || (app.again[page] = (app.again[page] ?? 0) + 1) > TRIES) return
        const why = `The page "${p.title}", pages/${page}.tsx, failed on the phone: ${String(message).slice(0, 1500)}`
        // While Claude is at work, it comes along with the rest.
        return app.busy ? void (app.failedPage = { page, rev: id, why }) : app.work(`${why}\nFix the cause.`)
      }
      if (app.draft?.id !== id) return
      app.failed = String(message).slice(0, 1500)
      // A mistake that shows up later, when nobody is working on it.
      if (!app.busy && app.tries++ < TRIES) app.work(`Dennis was using the app and it failed: ${app.failed}\nFix the cause.`)
    },
    /** Throws one page away. */
    async unpage(_, { folder, page }) {
      const app = await get(folder)
      if (!Object.hasOwn(app.pages, page)) return
      rmSync(join(app.dir, 'src/apps', folder, 'pages', `${page}.tsx`), { force: true })
      app.tell(`Dennis threw away the page "${app.pages[page].title}".`)
      app.showPages()
    },
    async keep(p, { folder, quick }) {
      const app = await get(folder)
      // A phone that lost its connection asks again while the first time still runs.
      if (app.busy && !app.keeping) throw new Error('Wait until Claude is done.')
      await app.catching
      if (!app.keeping) app.set('Checking everything')
      const mine = (app.keeping ??= app.finished(quick === true).finally(() => { app.keeping = null; app.set('') }))
      try {
        p.send({ type: 'finished', folder, ...(await mine) })
      } catch (e) {
        if (!e.checks) throw e
        p.send({ type: 'sorry', folder, about: 'keep', message: 'One of the checks found something, so Claude is fixing that first.' })
        if (app.busy) return
        app.say('note', 'One of the checks found something, so Claude is fixing that first. Then you can keep it.')
        app.work(`Dennis wants to keep the app, but the checks before that failed:\n${e.message}\nFix it.`)
      }
    },
    async kept(_, { folder, at }) {
      const app = await get(folder), v = app.saved.versions.find((x) => x.id === at) ?? app.saved.versions.find((x) => x.id === app.saved.at)
      if (v) v.kept = Date.now()
      app.save()
      app.say('note', app.trial ? 'The whole iPhone test runs on this version now. It reaches your iPhone only if that passes, which takes an hour or more.' : 'Kept. It goes to Everything once GitHub has checked it too.')
      tell(folder, { type: 'versions', folder, versions: app.saved.versions, at: app.saved.at })
    },
    /** How the checks on GitHub of a version you kept went. */
    async tested(_, { folder, ok, why }) {
      const app = await get(folder)
      // Other apps may want what is new in it right away.
      if (ok) fetched = 0
      if (!app.trial) {
        if (ok) return void app.say('note', 'GitHub checked it, and it is in Everything now.')
        app.say('note', 'GitHub found a problem, so your iPhone keeps what it had. Claude is looking at it.')
        const what = `Dennis wanted to keep the app, but the checks on GitHub stopped:\n${String(why || 'They gave no reason.').slice(0, 4000)}\nFix it if it is in this app. When you're done, tell Dennis to choose Keep again.`
        return app.busy ? app.tell(what) : app.work(what)
      }
      if (ok) return void app.say('note', 'The iPhone test passed, and this version is on its way to your iPhone.')
      app.say('note', 'The iPhone test stopped, so your iPhone keeps what it had. Claude is looking at it.')
      const what = `The iPhone test of the version Dennis wanted to keep stopped:\n${String(why ?? '').slice(0, 2000)}\nIf the app is wrong, fix it. If only the steps in .maestro/tour/ don't fit the new screens any more, change those, and keep everything they make sure of. When you're done, tell Dennis to choose Keep again.`
      if (app.busy) app.tell(what)
      else app.work(what)
    },
    async remove(p, { folder }) {
      const app = await get(folder)
      app.stop()
      open.delete(folder)
      await git(repo, 'worktree', 'remove', '--force', app.dir)
      await git(repo, 'branch', '-D', `draft/${folder}`)
      rmSync(app.file, { force: true })
      rmSync(app.pagesFile, { force: true })
      rmSync(join(home, 'photos', folder), { recursive: true, force: true })
      for (const q of people) if (q.folder === folder) q.folder = null
      tellApps()
    },
  }

  const http = createServer((_, res) => res.writeHead(200, { 'content-type': 'text/plain' }).end('The builder is running.\n'))
  const sockets = new WebSocketServer({ server: http, maxPayload: 32 << 20 })
  sockets.on('connection', (ws) => {
    const p = { folder: null, can: [], send: (m) => ws.readyState === 1 && ws.send(JSON.stringify(m)) }
    let known = false, alive = true, line = Promise.resolve()
    const late = setTimeout(() => ws.close(4001, 'No key'), 5000)
    const beat = setInterval(() => { if (!alive) return ws.terminate(); alive = false; ws.ping() }, 30_000)
    ws.on('pong', () => (alive = true))
    ws.on('error', () => {})
    ws.on('close', () => { clearTimeout(late); clearInterval(beat); people.delete(p) })
    ws.on('message', (data) => {
      let m
      try { m = JSON.parse(String(data)) } catch { return }
      if (!known) {
        if (m?.type !== 'hello' || !same(m.key, key)) return ws.close(4001, 'Wrong key')
        known = true
        p.can = Array.isArray(m.can) ? m.can.map(String) : []
        clearTimeout(late)
        people.add(p)
        return p.send(apps(p))
      }
      if (typeof m?.type !== 'string' || !Object.hasOwn(does, m.type)) return
      const go = () => does[m.type](p, m)
      const oops = (e) => { p.send({ type: 'sorry', folder: m.folder, about: m.type, mid: m.mid, message: String(e.message).slice(0, 400) }); if (m.folder && open.has(m.folder)) void open.get(m.folder).then((a) => { if (a.busy === 'Checking everything') a.set('') }).catch(() => {}) }
      // One at a time, except what has to get through while a long one runs.
      if (['stop', 'failed', 'apps', 'say'].includes(m.type)) Promise.resolve().then(go).catch(oops)
      else line = line.then(go).catch(oops)
    })
  })
  // Claude is let go when nobody has asked anything for a while. The conversation picks up where it was.
  // Claude rests when an app isn't used, except for the last one, so you can always reach that from the Claude app.
  async function tend() {
    const last = readdirSync(join(home, 'apps')).filter((f) => FOLDER.test(f.slice(0, -5)) && f.endsWith('.json')).map((f) => ({ folder: f.slice(0, -5), at: statSync(join(home, 'apps', f)).mtimeMs })).sort((a, b) => b.at - a.at)[0]?.folder
    if (last) await get(last).catch(() => null)
    for (const [folder, a] of open) {
      const app = await a.catch(() => null)
      if (!app || app.busy) continue
      if (folder !== last) { if (app.worker && Date.now() - app.used > idle) { app.worker.stop(); app.worker = null } }
      // One that can't start isn't tried over and over.
      else if (!app.worker && app.saved.started && Date.now() - (app.woken ?? 0) > idle) app.wake()
    }
  }
  const rest = setInterval(() => void tend().catch(() => {}), 60_000)
  void tend().catch(() => {})
  rest.unref()
  return new Promise((done) => http.listen(port, host, () => done({ port: http.address().port, busy: () => people.size > 0 || working.size > 0, close: async () => { clearInterval(rest); for (const a of open.values()) (await a.catch(() => null))?.stop(); for (const c of sockets.clients) c.terminate(); await new Promise((r) => http.close(r)) } })))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { BUILDER_KEY: key, BUILDER_HOME: home, BUILDER_PORT: port } = process.env
  if (!key || key.length < 24 || !home) { console.error('BUILDER_KEY and BUILDER_HOME have to be set.'); process.exit(1) }
  const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..')
  const { port: at, busy } = await builder({ repo, home, key, port: Number(port ?? 8010) })
  console.log(`The builder is listening on port ${at}.`)
  // Newer code for the builder itself. When nobody is using it, it stops, and builder/start.sh starts it again with that code.
  setInterval(() => {
    if (busy()) return
    void run('git', ['fetch', '-q', 'origin', 'main'], { cwd: repo })
      .then(() => run('git', ['diff', '--quiet', 'HEAD', 'origin/main', '--', 'builder', 'package-lock.json'], { cwd: repo }))
      .catch((e) => { if (e.code === 1 && !e.stderr && !busy()) process.exit(0) })
  }, 3_600_000)
}
