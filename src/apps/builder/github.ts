import { AppState } from 'react-native'
import { createStore } from '../../kit/store'
import { fetchNewest } from '../../kit/updates'
import { trials } from '../../kit/app'
import { allowed, allowedInTrial, listed, type Finished } from './core'
import { finish, hold, send } from './link'
import { handOver, pen, testing, type Trying } from './store'

// Keeping an app: this phone puts its files in the repository, with a key only it has. Then GitHub checks everything
// again and sends it to the phone. The builder's server never gets that key.
// Saving takes a few seconds and is all the phone has to stay open for. The checks run on GitHub, and are picked up here the next time.

const REPO = 'https://api.github.com/repos/ddennis924/the-everything-app'
/** How far keeping each app is, in words. `done` once this iPhone has nothing left to do: `saved` while GitHub checks it, and then how that went. */
export interface Far { says: string; done?: 'saved' | 'ready' | 'waits' | 'failed' }
export const keeping = createStore<Record<string, Far>>({})
const tell = (folder: string, says: string, done?: Far['done']) => keeping.set((all) => ({ ...all, [folder]: { says, done } }))
/** The line dropped. Anything else that goes wrong is an answer, and asking again wouldn't change it. */
class Dropped extends Error { message = 'The connection was lost. Try again.' }
const call = async (url: string, how?: RequestInit) => {
  try {
    const r = await fetch(url, how)
    return { ok: r.ok, status: r.status, text: await r.text() }
  } catch { throw new Dropped() }
}

/** What anyone may read. The key isn't needed for it, and may not be allowed to. */
async function read<T>(path: string): Promise<T> {
  const ask = (key: string | null) => call(REPO + path, { headers: { Accept: 'application/vnd.github+json', ...(key && { Authorization: `Bearer ${key}` }) }, credentials: 'omit' })
  const mine = await ask(pen.get()), r = !mine.ok && pen.get() ? await ask(null) : mine
  if (!r.ok) throw new Error(`GitHub said no (${r.status}).`)
  return JSON.parse(r.text) as T
}
async function api<T>(path: string, body?: unknown, method = body ? 'POST' : 'GET'): Promise<T> {
  const r = await call(REPO + path, { method, headers: { Authorization: `Bearer ${pen.get()}`, Accept: 'application/vnd.github+json' }, body: body ? JSON.stringify(body) : undefined, credentials: 'omit' })
  if (r.status === 401) throw new Error("GitHub doesn't accept the key any more. Add a new one.")
  if (r.status === 403 || r.status === 404) throw new Error("The GitHub key isn't allowed to do this. It needs Contents: Read and write, for this repository.")
  if (!r.ok) throw new Error(`GitHub said no (${r.status}).`)
  return JSON.parse(r.text) as T
}

/** Something is kept on a branch of its own. GitHub checks it there, and only then puts it on main: `.github/workflows/keep.yml`, or `trial.yml` for one with `trial`. */
const branchOf = (folder: string) => `${trials.get()[folder] ? 'trial' : 'keep'}/${folder}`
const shaOf = async (branch: string) => (await api<{ ref: string; object: { sha: string } }[]>(`/git/matching-refs/heads/${branch}`)).find((r) => r.ref === `refs/heads/${branch}`)?.object.sha

const entry = (folder: string) => testing.get().find((t) => t.folder === folder)
const note = (folder: string, more: Partial<Trying>) => testing.set((all) => all.map((t) => (t.folder === folder ? { ...t, ...more } : t)))
const forget = (folder: string) => testing.set((all) => all.filter((t) => t.folder !== folder))

/** Checks what the server made against what this phone allows, and saves it in one step. The commit it became, `same` when it changes nothing, or null when main moved on. */
async function put({ folder, base, files }: Finished, name: string): Promise<string | 'same' | null> {
  const trial = trials.get()[folder], branch = branchOf(folder)
  if (files.some((f) => !(trial ? allowedInTrial(folder, f.path, trial) : allowed(folder, f.path)))) throw new Error('The server wanted to change something outside this app, so nothing was kept.')
  if ((await api<{ object: { sha: string } }>('/git/ref/heads/main')).object.sha !== base) return null
  // The two lists are worked out here. Whatever else the server put in them would show.
  for (const file of ['index.ts', 'rules.ts'] as const) {
    const change = files.find((f) => f.path === `src/apps/${file}`)
    if (!change) continue
    const r = await call(`https://raw.githubusercontent.com/ddennis924/the-everything-app/${base}/src/apps/${file}`)
    if (!r.ok) throw new Error('GitHub could not be read. Try again.')
    if (change.text !== listed(file, r.text, folder, name)) throw new Error('The server changed the list of apps in a way it should not, so nothing was kept.')
  }
  if (!files.length) return 'same'
  const tree = await api<{ sha: string }>('/git/trees', { base_tree: base, tree: files.map((f) => ({ path: f.path, mode: '100644', type: 'blob', ...(f.text === null ? { sha: null } : { content: f.text }) })) })
  // The very same thing may be there already, when the line dropped after it was saved or when you choose Keep twice.
  const had = entry(folder), there = await shaOf(branch)
  for (const x of [had, had?.last]) if (x?.made && x.tree === tree.sha && there === x.made) return x.made
  const commit = await api<{ sha: string }>('/git/commits', { message: `Keep ${name}\n\nMade in the Builder.`, tree: tree.sha, parents: [base] })
  note(folder, { made: commit.sha, tree: tree.sha })
  if (there) await api(`/git/refs/heads/${branch}`, { sha: commit.sha, force: true }, 'PATCH')
  else await api('/git/refs', { ref: `refs/heads/${branch}`, sha: commit.sha })
  return commit.sha
}

/** Whether a commit this phone made reached GitHub, when the line dropped before it said so. */
async function landed(folder: string, sha: string) {
  if ((await shaOf(branchOf(folder))) === sha) return true
  return ['identical', 'behind'].includes((await api<{ status: string }>(`/compare/main...${sha}`)).status)
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))
/** Until Everything is on the screen. iOS lets nothing through the line while it isn't. */
const here = () => new Promise<void>((good) => {
  if (AppState.currentState !== 'background') return good()
  const sub = AppState.addEventListener('change', (s) => { if (s === 'active') { sub.remove(); good() } })
})

/** Keeps an app, or has it tested first. Choosing it again is safe: each app has one place on GitHub. */
export async function keep(folder: string, name: string) {
  const now = keeping.get()[folder]
  if (now && !now.done) return
  // What was saved before stays known, so the same thing isn't saved twice.
  const had = entry(folder)
  testing.set((all) => [...all.filter((t) => t.folder !== folder), { folder, name, ...(had?.commit && { last: { made: had.commit, tree: had.tree } }) }])
  await save(folder)
  void follow()
}

const saving = new Set<string>()
/** The part this iPhone has to do itself. If you leave halfway, it goes on when you come back. */
async function save(folder: string, back = false) {
  if (saving.has(folder)) return
  saving.add(folder)
  const letGo = hold()
  try {
    tell(folder, 'Saving it. Stay here for a few seconds.')
    let sha: string | 'same' | null = null
    for (let i = 0, drops = 0; i < 3 && !sha; i++) {
      const { name = '', made } = entry(folder)!
      try {
        // You left after it was sent, and before GitHub's answer came.
        if ((back || drops) && made && (await landed(folder, made))) { sha = made; break }
        const files = await finish(folder)
        if (files.folder !== folder) throw new Error('The server sent another app.')
        sha = await put(files, name)
        if (sha && sha !== 'same' && files.at) note(folder, { at: files.at })
      } catch (e) {
        if (!(e instanceof Dropped) || ++drops > 5) throw e
        i--
        await pause(1000)
        await here()
      }
    }
    if (!sha) throw new Error('Something else is being added right now. Try again in a minute.')
    if (sha === 'same') {
      forget(folder)
      return tell(folder, trials.get()[folder] ? 'This is the same as what you have, so there is nothing to test.' : 'This is already kept. If you don\'t see it yet, close Everything and open it again.', 'waits')
    }
    handOver(folder)
    note(folder, { commit: sha })
    tell(folder, SAVED(folder), 'saved')
  } catch (e) {
    forget(folder)
    tell(folder, (e as Error).message, 'failed')
  } finally {
    saving.delete(folder)
    letGo()
  }
}
const SAVED = (folder: string) => (trials.get()[folder] ? 'Saved. The iPhone test is running. It takes an hour or more, and you can close the app.' : 'Saved. You can close the app now. GitHub checks it, which takes some minutes, and then it comes to your iPhone by itself.')

const following = new Set<string>()
/** Picks up every app that was being kept. It goes on by itself on GitHub, and this finds out how it went. */
export async function follow() {
  await Promise.all(testing.get().map(async ({ folder, commit }) => {
    if (following.has(folder) || saving.has(folder)) return
    following.add(folder)
    try {
      if (!commit) await save(folder, true)
      await watch(folder)
    } finally { following.delete(folder) }
  }))
}

interface Run { id: number; path: string; status: string; conclusion: string | null }
async function watch(folder: string) {
  for (let t = entry(folder); t?.commit; t = entry(folder)) {
    const { commit } = t, trial = Boolean(trials.get()[folder]), file = trial ? '/trial.yml' : '/keep.yml'
    if (keeping.get()[folder]?.done !== 'saved') tell(folder, SAVED(folder), 'saved')
    // Your server hears it even when you left right after saving.
    if (!t.told && send({ type: 'kept', folder, at: t.at })) note(folder, { told: true })
    const run = await read<{ workflow_runs: Run[] }>(`/actions/runs?head_sha=${commit}`).then((r) => r.workflow_runs.find((x) => x.path.endsWith(file)), () => undefined)
    // Something newer was kept in the meantime.
    if (entry(folder)?.commit !== commit) { await pause(1000); continue }
    if (run?.status !== 'completed') { await pause(trial ? 30_000 : 10_000); continue }
    const jobs = await jobsOf(run.id)
    if (!jobs) { await pause(10_000); continue }
    const went = (name: string) => jobs.find((j) => j.name === name)?.conclusion
    // Once it is on main it is kept, also if sending it went wrong.
    const ok = trial ? run.conclusion === 'success' : went('put') === 'success', why = ok ? '' : await whyNot(jobs)
    // It is only done once your server knows, because Claude has to fix it.
    if (!entry(folder)?.told || !send({ type: 'tested', folder, ok, why })) { await pause(5000); continue }
    forget(folder)
    if (!ok) return tell(folder, trial ? 'The iPhone test stopped, so your iPhone keeps what it had. Claude is looking at it.' : 'GitHub found a problem, so your iPhone keeps what it had. Claude is looking at it.', 'failed')
    if (went('waits') === 'success') return tell(folder, 'Kept. It comes to your iPhone with the next tested version.', 'waits')
    if (went('send') === 'failure') return tell(folder, 'Kept, but it could not be sent to your iPhone. Tell Claude in the project.', 'waits')
    for (let i = 0; i < 6; i++) {
      if (await fetchNewest().catch(() => false)) return tell(folder, trial ? 'It passed, and is ready on this iPhone.' : 'Kept, and ready on this iPhone.', 'ready')
      await pause(5000)
    }
    return tell(folder, `${trial ? 'It passed.' : 'Kept.'} If you don't see it yet, close Everything and open it again.`, 'waits')
  }
}

interface Job { id: number; name: string; conclusion: string | null }
const jobsOf = (run: number) => read<{ jobs: Job[] }>(`/actions/runs/${run}/jobs`).then((r) => r.jobs, () => null)
/** What the checks said about why they stopped. */
async function whyNot(jobs: Job[]): Promise<string> {
  try {
    const all = await Promise.all(jobs.filter((j) => j.conclusion === 'failure').map((j) => read<{ message: string; annotation_level: string }[]>(`/check-runs/${j.id}/annotations`)))
    return all.flat().filter((a) => a.annotation_level === 'failure' && !/exit code/.test(a.message)).map((a) => a.message).join('\n')
  } catch { return '' }
}
