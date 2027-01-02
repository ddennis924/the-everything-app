// Tries the builder's server from start to finish on this computer, with a stand-in for Claude. Nothing leaves the computer.
//   node tools/try-builder.mjs           checks it, in about a minute
//   node tools/try-builder.mjs --many    only an app with many pages, Bucketwise, and --apps only the rest. They can run at the same time
//   node tools/try-builder.mjs --stay    keeps it running, and prints the code to paste into the app
import { execFileSync } from 'node:child_process'
import { appendFileSync, cpSync, existsSync, mkdtempSync, readFileSync, realpathSync, writeFileSync, rmSync, symlinkSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { create } from '../builder/apps.mjs'
import { builder } from '../builder/server.mjs'
import { standin } from '../builder/standin.mjs'
const { WebSocket } = createRequire(import.meta.url)('ws')

const here = resolve(import.meta.dirname, '..'), stay = process.argv.includes('--stay'), room = mkdtempSync(join(tmpdir(), 'builder-')), repo = join(room, 'repo'), key = 'only-for-trying-'.repeat(2)
// A copy with what isn't committed yet, so that trying never touches this folder.
const git = (...a) => execFileSync('git', ['-c', 'user.name=Try', '-c', 'user.email=try@localhost', ...a], { cwd: repo, encoding: 'utf8' }).trim()
execFileSync('git', ['clone', '-q', '--depth', '1', `file://${here}`, repo])
for (const f of execFileSync('git', ['ls-files', '-mo', '--exclude-standard'], { cwd: here, encoding: 'utf8' }).split('\n').filter(Boolean)) existsSync(join(here, f)) ? cpSync(join(here, f), join(repo, f)) : rmSync(join(repo, f))
symlinkSync(realpathSync(join(here, 'node_modules')), join(repo, 'node_modules'))
appendFileSync(join(repo, '.git/info/exclude'), 'node_modules\n')
create(repo, 'Notes') // Plays a finished app.
git('add', '-A')
git('commit', '-q', '--allow-empty', '-m', 'What is here now')
const said = [] // Everything Claude was told.
const awake = [] // Every time Claude was started, and for what.
const set = { repo, home: join(room, 'home'), key, port: stay ? 8010 : 0, host: '127.0.0.1', agent: (how, on) => { awake.push(how); const it = standin(how, on); return { ...it, say: (text, photos) => { said.push(text); return it.say(text, photos) } } }, naming: async () => 'Plant care', from: 'HEAD', fetchFirst: false }
let server = await builder(set)
const url = () => `ws://127.0.0.1:${server.port}`
if (stay) {
  console.log(`evb1.${Buffer.from(JSON.stringify({ u: url(), k: key })).toString('base64url')}`)
  const end = async () => { await server.close(); rmSync(room, { recursive: true, force: true }); process.exit(0) }
  process.on('SIGINT', end).on('SIGTERM', end)
} else {
  const ok = (what, yes) => { if (!yes) throw new Error(`Not so: ${what}`); console.log(`✓ ${what}`) }
  const phone = (k = key, can = []) => new Promise((good, bad) => {
    const ws = new WebSocket(url()), heard = [], waits = []
    ws.on('open', () => ws.send(JSON.stringify({ type: 'hello', key: k, can })))
    ws.on('close', (code) => bad(new Error(`closed ${code}`)))
    ws.on('message', (d) => { const m = JSON.parse(String(d)); heard.push(m); for (const w of [...waits]) if (w.is(m)) { waits.splice(waits.indexOf(w), 1); clearTimeout(w.timer); w.good(m) } if (heard.length === 1) good(it) })
    const it = {
      heard, send: (m) => ws.send(JSON.stringify(m)), close: () => ws.close(),
      next: (what, is, ms = 10_000) => new Promise((good, bad) => { waits.push({ is, good, timer: setTimeout(() => bad(new Error(`Never heard: ${what}. Last: ${JSON.stringify(heard.slice(-3)).slice(-900)}`)), ms) }) }),
    }
  })
  /** An app with many pages and something to protect. */
  const many = async () => {
    // An app with something to protect, on a phone that knows about made-up data.
    const older = await phone()
    older.send({ type: 'open', folder: 'bucketwise' })
    ok('an older phone can not open Bucketwise', (await older.next('sorry', (m) => m.type === 'sorry')).message.includes('too old'))
    older.close()
    const money = await phone(key, ['trial']), bw = join(room, 'home/work/bucketwise'), month = 'src/app/bucketwise/(tabs)/month/index.tsx', ready = () => money.next('done', (m) => m.type === 'busy' && m.busy === '', 20_000)
    ok('a newer one is told about it', money.heard[0].apps.some((a) => a.folder === 'bucketwise') && !older.heard[0].apps.some((a) => a.folder === 'bucketwise'))
    money.send({ type: 'open', folder: 'bucketwise' })
    const pipe = await money.next('app', (m) => m.type === 'app' || m.type === 'sorry')
    ok('all its pages come along, and no key or storage of its own', Object.keys(pipe.draft?.files ?? {}).some((f) => f.endsWith('(tabs)/month/index.tsx')) && pipe.draft.files['./trial.ts'])
    let over = ready()
    money.send({ type: 'say', folder: 'bucketwise', text: 'Change the month' })
    await over
    ok('Claude can change its screens', readFileSync(join(bw, month), 'utf8').includes('Money that left'))
    ok('and is told what it may not touch', awake.at(-1).trial.held.includes('src/apps/bucketwise/banks.ts'))
    // Someone else changes another part of it, and the file that is held.
    const edit = (f, a, b) => { const t = readFileSync(join(repo, f), 'utf8'); if (!t.includes(a)) throw new Error(`${f} has no ${a}`); writeFileSync(join(repo, f), t.replace(a, b)) }
    edit('src/app/bucketwise/payments.tsx', 'Every payment from every account', 'Each payment from each account')
    edit('src/apps/bucketwise/banks.ts', 'Not saved.', 'Never saved.')
    git('commit', '-qam', 'Made somewhere else')
    writeFileSync(join(bw, 'src/apps/bucketwise/rates.ts'), `${readFileSync(join(bw, 'src/apps/bucketwise/rates.ts'), 'utf8')}\n// not allowed\n`)
    execFileSync('git', ['-c', 'user.name=Try', '-c', 'user.email=try@localhost', 'commit', '-qam', 'A way around'], { cwd: bw })
    over = ready()
    money.send({ type: 'keep', folder: 'bucketwise' })
    const test = await money.next('finished', (m) => ['finished', 'sorry'].includes(m.type) || (m.type === 'chat' && m.entry.who === 'note'), 90_000)
    if (test.type !== 'finished') throw new Error(JSON.stringify(test).slice(0, 3000))
    await over
    ok('keeping it gives what changed there alone, on top of what others did', test.files.map((f) => f.path).filter((f) => !f.startsWith('supabase/')).join() === month && test.base === git('rev-parse', 'HEAD') && readFileSync(join(bw, 'src/app/bucketwise/payments.tsx'), 'utf8').includes('Each payment from each account') && readFileSync(join(bw, 'src/apps/bucketwise/banks.ts'), 'utf8').includes('Never saved.'))
    money.send({ type: 'kept', folder: 'bucketwise' })
    ok('and says that the test comes first', (await money.next('kept', (m) => m.type === 'chat')).entry.text.includes('only if that passes'))
    over = ready()
    money.send({ type: 'tested', folder: 'bucketwise', ok: false, why: 'light: 1-month stopped at: Money out' })
    await over
    ok('Claude hears where the iPhone test stopped', money.heard.some((m) => m.type === 'chat' && m.entry.text.includes('The iPhone test stopped')) && awake.at(-1).folder === 'bucketwise')
    // Going back must not take away what others did.
    money.send({ type: 'back', folder: 'bucketwise', id: money.heard.filter((m) => m.type === 'versions').at(-1).versions[0].id })
    await money.next('back', (m) => m.type === 'chat' && m.entry.text.startsWith('Back to'))
    ok('going back keeps what others changed', !readFileSync(join(bw, month), 'utf8').includes('Money that left') && readFileSync(join(bw, 'src/app/bucketwise/payments.tsx'), 'utf8').includes('Each payment from each account'))
    // Both change the same words.
    over = ready()
    money.send({ type: 'say', folder: 'bucketwise', text: 'Change the month' })
    await over
    edit(month, '<Section title="Money out">', '<Section title="Spent">')
    git('commit', '-qam', 'The same place')
    money.send({ type: 'keep', folder: 'bucketwise' })
    const twice = await money.next('sorry', (m) => m.type === 'sorry' || m.type === 'finished', 60_000)
    if (!twice.message?.includes('in the same places')) console.error(JSON.stringify(twice).slice(0, 400))
    ok('the same place changed twice is never guessed', twice.message?.includes('in the same places'))
    money.send({ type: 'remove', folder: 'bucketwise' })
    await money.next('apps', (m) => m.type === 'apps')
    money.close()
  }
  const done = (p) => p.next('done', (m) => m.type === 'busy' && m.busy === '', 20_000)
  try {
    if (!process.argv.includes('--apps')) await many()
    if (process.argv.includes('--many')) throw null
    ok('a wrong key is turned away', await phone('wrong').then(() => false, (e) => e.message === 'closed 4001'))
    let p = await phone()
    ok('it lists the apps it can change, and not Bucketwise', p.heard[0].apps.some((a) => a.folder === 'notes') && !p.heard[0].apps.some((a) => a.folder === 'bucketwise'))
    p.send({ type: 'new', wish: 'words are Water the fern' })
    const app = await p.next('app', (m) => m.type === 'app')
    ok('a new app opens at once, with a name of its own', app.name === 'Plant care' && app.folder === 'plantcare' && app.draft.files['./Page.tsx'])
    const first = await p.next('draft', (m) => m.type === 'draft')
    ok('the change you asked for arrives as a draft', first.draft.files['./Page.tsx'].code.includes('Water the fern'))
    await done(p)
    const finished = done(p)
    p.send({ type: 'say', folder: 'plantcare', text: 'Add a counter' })
    const drafts = []
    p.next('never', (m) => { if (m.type === 'draft') drafts.push(m.draft); return false }).catch(() => {})
    const versions = await p.next('version', (m) => m.type === 'versions')
    ok('files that do not fit together yet are not sent', drafts.length === 1 && Boolean(drafts[0].files['./Counter.tsx']))
    ok('each finished change is a version', versions.versions.length === 3)
    await finished
    p.send({ type: 'say', folder: 'plantcare', text: 'Break it' })
    const broken = await p.next('broken draft', (m) => m.type === 'draft')
    p.send({ type: 'failed', folder: 'plantcare', id: broken.draft.id, message: "Cannot read property 'oops' of null" })
    const fixed = await p.next('fixed draft', (m) => m.type === 'draft')
    ok('what fails on the phone is fixed without asking', !fixed.draft.files['./Page.tsx'].code.includes('oops'))
    await done(p)
    ok('each version knows the one it came from', versions.versions[0].empty && versions.versions[2].from === versions.versions[1].id)
    p.send({ type: 'say', folder: 'plantcare', text: 'Ask me something' })
    const asks = await p.next('question', (m) => m.type === 'chat' && m.entry.who === 'claude')
    ok('a question comes with answers to tap', asks.entry.text === 'Here is a start.\n\nWhich color?' && asks.entry.options.join() === 'Green,Blue')
    await done(p)
    const heard = p.next('heard', (m) => m.type === 'heard')
    p.send({ type: 'say', folder: 'plantcare', text: 'Green' })
    p.send({ type: 'say', folder: 'plantcare', text: 'And say it in words' })
    const waits = await p.next('waiting', (m) => m.type === 'chat' && m.entry.waiting)
    ok('what you say while it works waits until it is read', (await heard).id === waits.entry.id)
    await done(p)
    const parts = p.heard.filter((m) => m.type === 'part').map((m) => m.text), answer = p.heard.filter((m) => m.type === 'chat').map((m) => m.entry).find((e) => e.next)
    ok('an answer comes in bit by bit, without the lines that are for the phone', parts.includes('Done. Have a look.') && !parts.some((t) => /NEXT|ASK/.test(t)))
    ok('it comes with the steps before it and ideas for what is next', answer.text === 'Done. Have a look.' && answer.next.length === 2 && answer.steps.join() === 'Looking at the code,Changing the screen')
    ok('and leads to its version', versions.versions.some((v) => v.id === p.heard.find((m) => m.type === 'made').made))
    const dot = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
    p.send({ type: 'say', folder: 'plantcare', text: '', photos: [dot] })
    const shown = await p.next('photo said', (m) => m.type === 'chat' && m.entry.who === 'you')
    ok('Claude sees a photo', (await p.next('photo seen', (m) => m.type === 'chat' && m.entry.who === 'claude')).entry.text === 'I see 1 photo.')
    p.send({ type: 'photo', folder: 'plantcare', id: shown.entry.id, n: 0 })
    ok('and you can see it again', (await p.next('photo', (m) => m.type === 'photo')).data === dot)
    await p.next('done', (m) => m.type === 'busy' && m.busy === '')
    p.send({ type: 'say', folder: 'plantcare', text: 'Look', photos: [Buffer.from('<script>').toString('base64')] })
    ok('what is no photo is refused', (await p.next('sorry', (m) => m.type === 'sorry')).message.includes("can't be read"))
    p.send({ type: 'say', folder: 'plantcare', text: 'Add a clock', plan: true })
    ok('a plan ends in a question', (await p.next('plan', (m) => m.type === 'chat' && m.entry.who === 'claude')).entry.options.join() === 'Build it,Change the plan')
    await p.next('done', (m) => m.type === 'busy' && m.busy === '')
    p.send({ type: 'say', folder: 'plantcare', text: 'Who are you', model: 'haiku', effort: '--danger' })
    ok('another model takes over the same conversation', (await p.next('model', (m) => m.type === 'chat' && m.entry.who === 'claude')).entry.text === 'haiku again')
    await p.next('done', (m) => m.type === 'busy' && m.busy === '')
    const mine = (m) => m.type === 'chat' && m.entry.who !== 'you', idle = () => p.next('done', (m) => m.type === 'busy' && m.busy === '')
    const draw = async (text, more = {}) => { const end = idle(); p.send({ type: 'say', folder: 'plantcare', text, sees: true, ...more }); await end; return p.heard.filter((m) => m.type === 'pages').at(-1)?.pages }
    const before0 = p.heard.filter((m) => m.type === 'versions').length, drawn = await draw('Draw two ideas')
    const shows = p.heard.find((m) => m.type === 'showed')
    ok('pages are drawn beside the app, in order, under what you asked', drawn.map((x) => `${x.id} ${x.title} ${x.what}`).join() === '1-wall A wall of pots Draw two ideas,2-today Only today Draw two ideas' && Object.keys(drawn[0].files).includes('./pages/parts/Block.tsx'))
    ok('the answer leads to them, and the app has no new version', shows.shows.join() === '1-wall,2-today' && p.heard.filter((m) => m.type === 'versions').length === before0)
    p.send({ type: 'failed', folder: 'plantcare', page: '1-wall', id: 'older', message: 'No' })
    await draw('Who are you', { page: '1-wall' })
    ok('Claude hears which page you look at', said.at(-1).startsWith('(Dennis is looking at the page "A wall of pots", src/apps/plantcare/pages/1-wall.tsx') && p.heard.filter((m) => m.type === 'chat' && m.entry.who === 'you').at(-1).entry.about === 'A wall of pots')
    const fixes = p.next('a page to fix', (m) => m.type === 'busy' && m.busy)
    p.send({ type: 'failed', folder: 'plantcare', page: '1-wall', id: drawn[0].rev, message: 'It broke' })
    await fixes
    await idle()
    ok('a page that fails on the phone goes back to Claude', said.at(-1).includes('failed on the phone: It broke'))
    const broke = said.length, kept0 = await draw('Draw it badly')
    ok("one that can't be read is sent back, and the last one that could stays", said.length > broke + 1 && said.at(-1).includes("can't be shown") && kept0.find((x) => x.id === '2-today').title === 'Only today')
    await draw('Draw two ideas')
    p.send({ type: 'unpage', folder: 'plantcare', page: '2-today' })
    ok('a page can be thrown away', (await p.next('pages', (m) => m.type === 'pages')).pages.map((x) => x.id).join() === '1-wall')
    await draw('Thanks')
    ok('and Claude hears of it', said.at(-1).includes('threw away the page "Only today"'))
    p.send({ type: 'say', folder: 'plantcare', text: 'Count', mid: 'one' })
    p.send({ type: 'say', folder: 'plantcare', text: 'Count', mid: 'one' })
    await p.next('three', (m) => m.type === 'part' && m.text.endsWith('three'))
    ok('the same message is taken once', p.heard.filter((m) => m.type === 'chat' && m.entry.mid === 'one').length === 1)
    p.send({ type: 'stop', folder: 'plantcare' })
    ok('Stop keeps what was said until then', (await p.next('part kept', mine)).entry.text.startsWith('one two three'))
    await new Promise((r) => setTimeout(r, 300))
    ok('and says so, once', p.heard.filter(mine).at(-1).entry.text === 'Stopped.' && p.heard.filter((m) => mine(m) && m.entry.text.startsWith('one two')).length === 1)
    p.send({ type: 'again', folder: 'plantcare' })
    ok('Try again does what you asked last', (await p.next('again', mine)).entry.who === 'claude')
    await idle()
    p.send({ type: 'say', folder: 'plantcare', text: 'Count' })
    await p.next('one', (m) => m.type === 'part')
    p.send({ type: 'say', folder: 'plantcare', text: 'Ask me something' })
    await p.next('waiting', (m) => m.type === 'chat' && m.entry.waiting)
    p.send({ type: 'stop', folder: 'plantcare' })
    ok('what was waiting comes after Stop', Boolean((await p.next('next', (m) => m.type === 'chat' && m.entry.options)).entry.options))
    await idle()
    p.send({ type: 'new', wish: '', photos: [dot] })
    const photoSaid = p.next('photo said', (m) => m.type === 'chat' && m.entry.photos === 1)
    const made = await p.next('app of a photo', (m) => m.type === 'app' || m.type === 'sorry')
    ok('a new app can start with a photo alone', made.name === 'New app' && Boolean(await photoSaid))
    await idle()
    p.send({ type: 'new', name: 'Twice', mid: 'two' })
    const twice = await phone(), both = twice.next('app', (m) => m.type === 'app' || m.type === 'sorry')
    twice.send({ type: 'new', name: 'Twice', mid: 'two' })
    ok('asking for the same new app again makes one', (await both).folder === 'twice')
    twice.close()
    p.send({ type: 'open', folder: 'plantcare' })
    await p.next('app', (m) => m.type === 'app')
    const at = p.heard.filter((m) => m.type === 'versions' && m.folder === 'plantcare').at(-1).at
    p.send({ type: 'look', folder: 'plantcare', id: versions.versions[1].id })
    const looked = await p.next('look', (m) => m.type === 'look' || m.type === 'sorry')
    ok('looking at an old version changes nothing', looked.draft?.files['./Page.tsx'].code.includes('Water the fern') && !looked.draft.files['./Counter.tsx'] && p.heard.filter((m) => m.type === 'versions' && m.folder === 'plantcare').at(-1).at === at)
    const other = await phone()
    other.send({ type: 'open', folder: 'notes' })
    const notes = await other.next('app', (m) => m.type === 'app')
    ok('a finished app opens too, with how it is now to go back to', Boolean(notes.draft) && notes.versions.length === 1 && notes.at === notes.versions[0].id)
    // Another app was kept in the meantime.
    writeFileSync(join(repo, 'src/apps/notes/more.ts'), 'export const more = 1\n')
    git('add', '-A')
    git('commit', '-q', '-m', 'More in Notes')
    other.send({ type: 'open', folder: 'plantcare' })
    await other.next('app', (m) => m.type === 'app')
    for (let i = 0; i < 50 && !existsSync(join(room, 'home/work/plantcare/src/apps/notes/more.ts')); i++) await new Promise((r) => setTimeout(r, 100))
    ok('an app you come back to sees what another one has by now', existsSync(join(room, 'home/work/plantcare/src/apps/notes/more.ts')))
    other.send({ type: 'open', folder: '../../etc' })
    ok('a strange name is refused', (await other.next('sorry', (m) => m.type === 'sorry')).message === 'There is no such app.')
    other.close()
    const call = async (name) => { const end = idle(); p.send({ type: 'say', folder: 'plantcare', text: `Call it ${name}` }); await end }
    const list = () => readFileSync(join(room, 'home/work/plantcare/src/apps/rules.ts'), 'utf8'), about = () => JSON.parse(readFileSync(join(room, 'home/work/plantcare/src/apps/plantcare/app.json'), 'utf8'))
    const renamed = p.next('new name', (m) => m.type === 'app' && m.name === 'Fern club')
    await call('Fern club')
    ok('another name reaches the phone and the lists', Boolean(await renamed) && list().includes('"Fern club": plantcare') && !list().includes('Plant care') && about().bundleIdentifier === 'app.fernclub.q7m4x2')
    await call('Everything')
    ok("Everything's own name is refused", list().includes('"Fern club": plantcare') && p.heard.filter((m) => m.type === 'app').at(-1).name === 'Fern club')
    await call('Comet')
    // An app that got Everything's name before that was refused, and another one since.
    const before = versions.versions[0].id
    p.send({ type: 'new', name: 'Everything' })
    ok('nor can a new app have it', (await p.next('sorry', (m) => m.type === 'sorry')).message === "An app can't be called Everything. Try another name.")
    p.send({ type: 'new', name: 'Comet' })
    ok('or the name another app was given', (await p.next('sorry', (m) => m.type === 'sorry')).message === 'There already is an app called Comet.')
    p.send({ type: 'back', folder: 'plantcare', id: before })
    const old = await p.next('old draft', (m) => m.type === 'draft')
    ok('going back brings the old files, and only those', !old.draft.files['./Counter.tsx'])
    p.close()
    await server.close()
    awake.length = 0
    // The lists as an older server left them: the app had Everything's name first, and its new one never got there.
    writeFileSync(join(room, 'home/work/plantcare/src/apps/plantcare/app.json'), JSON.stringify({ ...about(), name: 'Comet', bundleIdentifier: 'app.everything.q7m4x2' }, null, 2))
    writeFileSync(join(room, 'home/work/plantcare/src/apps/rules.ts'), list().replace('"Plant care": plantcare', 'Everything: plantcare'))
    // Everything around it moved on in the meantime.
    writeFileSync(join(repo, 'tools/newer.txt'), 'newer')
    git('rm', '-q', 'APPS.md')
    git('add', '-A')
    git('commit', '-q', '-m', 'Newer')
    server = await builder(set)
    p = await phone()
    await new Promise((r) => setTimeout(r, 1500))
    ok('the app you used last can be reached from the Claude app after a restart', awake.length === 1 && awake[0].folder === 'plantcare' && awake[0].resume)
    p.send({ type: 'open', folder: 'plantcare' })
    const again = await p.next('app', (m) => m.type === 'app')
    ok('a name an older server left half done is put right', again.name === 'Comet' && list().includes('Comet: plantcare') && !list().includes('Everything: plantcare') && about().bundleIdentifier === 'app.comet.q7m4x2')
    const has = (f) => existsSync(join(room, 'home/work/plantcare', f))
    ok('an app that was begun earlier gets the newest of what is around it', has('tools/newer.txt') && !has('APPS.md') && has('src/apps/plantcare/Page.tsx'))
    ok('pages outlast going back and a restart', again.pages.map((x) => x.id).join() === '1-wall' && has('src/apps/plantcare/pages/1-wall.tsx'))
    ok('all of it is there after a restart', again.chat.length > 6 && again.versions.length >= 3 && again.at === versions.versions[0].id && again.draft.id === old.draft.id)
    p.send({ type: 'keep', folder: 'plantcare' })
    const kept = await p.next('finished', (m) => ['finished', 'chat', 'sorry'].includes(m.type), 90_000)
    if (kept.type !== 'finished') throw new Error(JSON.stringify(kept))
    const paths = kept.files.map((f) => f.path).sort()
    ok('pages are not kept with the app', !paths.some((f) => f.includes('/pages/')))
    ok(`keeping gives checked files, for this app and the lists alone`, paths.every((f) => /^src\/(apps|app)\/plantcare\/|^src\/apps\/(index|rules)\.ts$|^supabase\/functions\/everything\/index\.ts$/.test(f)) && paths.includes('src/apps/index.ts') && paths.includes('supabase/functions/everything/index.ts') && kept.files.find((f) => f.path === 'src/apps/rules.ts').text.includes('Comet: plantcare'))
    // A newer phone leaves the checks to GitHub, and asks again on a new line when the first one dropped.
    const quick = { type: 'keep', folder: 'plantcare', quick: true, mid: 'k' }, second = await phone(), began = Date.now(), same = second.next('finished twice', (m) => m.type === 'finished' || m.type === 'sorry', 20_000)
    const first0 = p.next('finished', (m) => m.type === 'finished' || m.type === 'sorry', 20_000)
    p.send(quick)
    second.send(quick)
    const [a, b] = await Promise.all([first0, same])
    ok(`without the checks the files take ${((Date.now() - began) / 1000).toFixed(1)} s, and asking twice gives the same`, a.type === 'finished' && JSON.stringify(a) === JSON.stringify(b) && JSON.stringify(a.files) === JSON.stringify(kept.files) && a.at === again.at)
    second.close()
    p.send({ type: 'kept', folder: 'plantcare', at: a.at })
    ok('the version that was kept is marked', (await p.next('versions', (m) => m.type === 'versions')).versions.find((v) => v.id === a.at).kept > 0)
    const mends = idle()
    p.send({ type: 'tested', folder: 'plantcare', ok: false, why: 'Page.tsx(3,1): error TS1005' })
    await mends
    ok('Claude hears what the checks on GitHub found', said.at(-1).includes('error TS1005') && p.heard.some((m) => m.type === 'chat' && m.entry.text.startsWith('GitHub found a problem')))
    p.send({ type: 'remove', folder: 'plantcare' })
    ok('thrown away is gone', !(await p.next('apps', (m) => m.type === 'apps')).apps.some((a) => a.folder === 'plantcare'))
    p.send({ type: 'open', folder: 'plantcare' })
    await p.next('sorry', (m) => m.type === 'sorry')
    p.send({ type: 'new', name: 'Plant care' })
    ok('and its name is free again', (await p.next('app', (m) => m.type === 'app' || m.type === 'sorry')).type === 'app')
    p.close()
    console.log('All good.')
  } catch (e) { if (e) { console.error(e.message); process.exitCode = 1 } else console.log('All good.') }
  await server.close()
  rmSync(room, { recursive: true, force: true })
  process.exit()
}
