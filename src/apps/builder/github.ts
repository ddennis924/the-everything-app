import { createStore } from '../../kit/store'
import { fetchNewest } from '../../kit/updates'
import { trials } from '../../kit/app'
import { allowed, allowedInTrial, listed, type Finished } from './core'
import { finish, send } from './link'
import { handOver, pen, testing } from './store'

// Keeping an app: this phone puts its files in the repository, with a key only it has. Then GitHub checks everything
// again and sends it to the phone. The builder's server never gets that key.

const REPO = 'https://api.github.com/repos/ddennis924/the-everything-app'
/** How far keeping is, in words. `done` once it is on this phone, or can't get further by itself. */
export const keeping = createStore<{ folder: string; says: string; done?: 'ready' | 'waits' | 'failed' } | null>(null)

/** What anyone may read. The key isn't needed for it, and may not be allowed to. */
async function read<T>(path: string): Promise<T> {
  const r = await fetch(REPO + path, { headers: { Accept: 'application/vnd.github+json', ...(pen.get() && { Authorization: `Bearer ${pen.get()}` }) }, credentials: 'omit' })
  if (!r.ok) throw new Error(`GitHub said no (${r.status}).`)
  return (await r.json()) as T
}
async function api<T>(path: string, body?: unknown, method = body ? 'POST' : 'GET'): Promise<T> {
  const r = await fetch(REPO + path, { method, headers: { Authorization: `Bearer ${pen.get()}`, Accept: 'application/vnd.github+json' }, body: body ? JSON.stringify(body) : undefined, credentials: 'omit' })
  if (r.status === 401) throw new Error("GitHub doesn't accept the key any more. Add a new one.")
  if (r.status === 403 || r.status === 404) throw new Error("The GitHub key isn't allowed to do this. It needs Contents: Read and write, for this repository.")
  if (!r.ok) throw new Error(`GitHub said no (${r.status}).`)
  return (await r.json()) as T
}

/** Checks what the server made against what this phone allows, and puts it on the newest version in one step. */
async function put({ folder, base, files }: Finished, name: string): Promise<string | null> {
  const trial = trials.get()[folder]
  if (files.some((f) => !(trial ? allowedInTrial(folder, f.path, trial) : allowed(folder, f.path)))) throw new Error('The server wanted to change something outside this app, so nothing was kept.')
  const head = (await api<{ object: { sha: string } }>('/git/ref/heads/main')).object.sha
  if (head !== base) return null
  // The two lists are worked out here. Whatever else the server put in them would show.
  for (const file of ['index.ts', 'rules.ts'] as const) {
    const change = files.find((f) => f.path === `src/apps/${file}`)
    if (!change) continue
    const r = await fetch(`https://raw.githubusercontent.com/ddennis924/the-everything-app/${base}/src/apps/${file}`)
    if (!r.ok) throw new Error('GitHub could not be read. Try again.')
    if (change.text !== listed(file, await r.text(), folder, name)) throw new Error('The server changed the list of apps in a way it should not, so nothing was kept.')
  }
  if (!files.length) {
    if (trial) throw new Error('This is the same as what you have, so there is nothing to test.')
    return head
  }
  const tree = await api<{ sha: string }>('/git/trees', { base_tree: base, tree: files.map((f) => ({ path: f.path, mode: '100644', type: 'blob', ...(f.text === null ? { sha: null } : { content: f.text }) })) })
  const commit = await api<{ sha: string }>('/git/commits', { message: `Keep ${name}\n\nMade in the Builder.`, tree: tree.sha, parents: [base] })
  // One with `trial` never goes to main from here. GitHub tests it on a branch of its own, and only then puts it there: `.github/workflows/trial.yml`.
  if (trial) {
    const refs = await api<{ ref: string }[]>(`/git/matching-refs/heads/trial/${folder}`)
    if (refs.some((r) => r.ref === `refs/heads/trial/${folder}`)) await api(`/git/refs/heads/trial/${folder}`, { sha: commit.sha, force: true }, 'PATCH')
    else await api('/git/refs', { ref: `refs/heads/trial/${folder}`, sha: commit.sha })
    return commit.sha
  }
  await api('/git/refs/heads/main', { sha: commit.sha, force: false }, 'PATCH')
  return commit.sha
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))
export async function keep(folder: string, name: string) {
  const now = keeping.get()
  if (now && !now.done) return
  const tell = (says: string, done?: 'ready' | 'waits' | 'failed') => keeping.set(() => ({ folder, says, done }))
  try {
    let sha: string | null = null
    // Something else may be added in between. Then it is checked again on top of that.
    for (let i = 0; i < 3 && !sha; i++) {
      tell('Checking everything')
      const files = await finish(folder)
      if (files.folder !== folder) throw new Error('The server sent another app.')
      tell('Saving it')
      sha = await put(files, name)
    }
    if (!sha) throw new Error('Something else is being added right now. Try again in a minute.')
    handOver(folder)
    send({ type: 'kept', folder })
    if (!trials.get()[folder]) return await arrive(sha, tell)
    testing.set(() => ({ folder, commit: sha! }))
    void follow()
  } catch (e) {
    tell((e as Error).message, 'failed')
  }
}

/** Follows it through GitHub's checks to this phone. */
async function arrive(sha: string, tell: (says: string, done?: 'ready' | 'waits' | 'failed') => void) {
  tell('GitHub is checking it')
  for (let i = 0; i < 90; i++) {
    await pause(10_000)
    const runs = await api<{ workflow_runs: { id: number; path: string; status: string; conclusion: string | null }[] }>(`/actions/runs?head_sha=${sha}`).catch(() => null)
    const run = runs?.workflow_runs.find((r) => r.path.endsWith('/update.yml'))
    if (run?.status !== 'completed') continue
    if (run.conclusion !== 'success') return tell('GitHub found a problem, so your phone keeps what it had. Tell Claude in the project.', 'failed')
    const { jobs } = await api<{ jobs: { name: string; conclusion: string | null }[] }>(`/actions/runs/${run.id}/jobs`)
    if (jobs.find((j) => j.name === 'send')?.conclusion !== 'success') return tell('Kept. It comes to your phone with the next tested version.', 'waits')
    tell('Getting it')
    for (let j = 0; j < 12; j++) {
      if (await fetchNewest().catch(() => false)) return tell('Kept, and ready on this iPhone.', 'ready')
      await pause(5000)
    }
    return tell('Kept. You get it the next time Everything opens.', 'waits')
  }
  tell('Kept. GitHub is still checking it, and it comes by itself after that.', 'waits')
}

let following = false
/** Follows a version through the iPhone test, for as long as the builder is open. It goes on by itself on GitHub, and is picked up here the next time. */
export async function follow() {
  if (following || !testing.get()) return
  following = true
  try {
    for (let i = 0; testing.get(); i++) {
      const { folder, commit } = testing.get()!, tell = (says: string, done?: 'ready' | 'waits' | 'failed') => keeping.set(() => ({ folder, says, done }))
      if (!i) tell('The iPhone test is running. It takes an hour or more, and you can close the app.', 'waits')
      const run = await read<{ workflow_runs: { id: number; path: string; status: string; conclusion: string | null }[] }>(`/actions/runs?head_sha=${commit}`).then((r) => r.workflow_runs.find((x) => x.path.endsWith('/trial.yml')), () => undefined)
      // Something newer was kept in the meantime.
      if (testing.get()?.commit !== commit) { i = -1; continue }
      if (run?.status !== 'completed') { await pause(30_000); continue }
      const ok = run.conclusion === 'success', why = ok ? '' : await whyNot(run.id)
      // It is only done once your server knows, because Claude has to fix it.
      if (!send({ type: 'tested', folder, ok, why })) { await pause(5000); continue }
      testing.set(() => null)
      if (!ok) return tell('The iPhone test stopped, so your iPhone keeps what it had. Claude is looking at it.', 'failed')
      const ready = await fetchNewest().catch(() => false)
      tell(ready ? 'It passed, and is ready on this iPhone.' : 'It passed. You get it the next time Everything opens.', ready ? 'ready' : 'waits')
    }
  } finally {
    following = false
  }
}
/** What the test said about why it stopped. */
async function whyNot(run: number): Promise<string> {
  try {
    const { jobs } = await read<{ jobs: { id: number; conclusion: string | null }[] }>(`/actions/runs/${run}/jobs`)
    const all = await Promise.all(jobs.filter((j) => j.conclusion !== 'success').map((j) => read<{ message: string; annotation_level: string }[]>(`/check-runs/${j.id}/annotations`)))
    return all.flat().filter((a) => a.annotation_level === 'failure' && !/exit code/.test(a.message)).map((a) => a.message).join('\n')
  } catch { return '' }
}
