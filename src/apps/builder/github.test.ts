import { beforeEach, expect, it, vi } from 'vitest'
import type { Finished } from './core'

// A pretend GitHub: one main, the branches, and a line that can drop before or after it did what was asked.
let main = 'base', refs: Record<string, string> = {}, trees: string[] = [], made = 0, drop: { at: RegExp; after: boolean; times: number } | null = null, run: object | null = null, jobs: { id: number; name: string; conclusion: string | null }[] = []
const files = { ok: [{ path: 'src/apps/plants/Page.tsx', text: 'new' }] } as { ok: Finished['files'] }
const sent: { type: string; [key: string]: unknown }[] = []
vi.stubGlobal('fetch', async (url: string, how: RequestInit = {}) => {
  const path = url.replace(/.*the-everything-app/, ''), line = `${how.method ?? 'GET'} ${path}`, body = how.body ? JSON.parse(String(how.body)) : null
  const falls = drop && drop.times > 0 && drop.at.test(line) && drop
  if (falls) { falls.times--; if (!falls.after) throw new Error('fetch failed') }
  const answer = () => {
    if (path.startsWith('/git/ref/heads/main')) return { object: { sha: main } }
    if (path.startsWith('/git/matching-refs/heads/')) return Object.entries(refs).map(([b, sha]) => ({ ref: `refs/heads/${b}`, object: { sha } }))
    if (path === '/git/trees') { const t = JSON.stringify(body); if (!trees.includes(t)) trees.push(t); return { sha: `tree${trees.indexOf(t)}` } }
    if (path === '/git/commits') return { sha: `commit${++made}` }
    if (line === 'POST /git/refs') { refs[body.ref.replace('refs/heads/', '')] = body.sha; return {} }
    if (line.startsWith('PATCH /git/refs/heads/')) { refs[path.replace('/git/refs/heads/', '')] = body.sha; return {} }
    if (path.startsWith('/compare/')) return { status: path.endsWith(main) ? 'identical' : 'ahead' }
    if (path.startsWith('/actions/runs?')) return { workflow_runs: run ? [run] : [] }
    if (path.endsWith('/jobs')) return { jobs }
    if (path.endsWith('/annotations')) return [{ message: 'Page.tsx: broken', annotation_level: 'failure' }, { message: 'Process completed with exit code 1.', annotation_level: 'failure' }]
    throw new Error(`Nobody asked for ${line}`)
  }
  const text = JSON.stringify(answer())
  if (falls) throw new Error('fetch failed')
  return { ok: true, status: 200, text: async () => text }
})
vi.mock('./link', () => ({ hold: () => () => {}, finish: async (folder: string): Promise<Finished> => ({ folder, base: main, files: files.ok, at: 'v1' }), send: (m: { type: string }) => { sent.push(m); return true } }))
vi.mock('../../kit/updates', () => ({ fetchNewest: async () => true }))
vi.useFakeTimers()
const { follow, keep, keeping } = await import('./github')
const { remembered, testing } = await import('./store')
const soon = (ms = 30_000) => vi.advanceTimersByTimeAsync(ms), now = () => keeping.get().plants
const passed = [{ id: 1, name: 'check', conclusion: 'success' }, { id: 2, name: 'put', conclusion: 'success' }, { id: 3, name: 'send', conclusion: 'success' }, { id: 4, name: 'waits', conclusion: 'skipped' }]
const ends = (conclusion: string, all: typeof jobs) => { run = { id: 9, path: '.github/workflows/keep.yml', status: 'completed', conclusion }; jobs = all }

beforeEach(async () => {
  ends('success', passed)
  await soon(60_000)
  testing.set(() => [])
  await soon(60_000)
  keeping.set(() => ({}))
  main = 'base'; refs = {}; trees = []; made = 0; drop = null; run = null; jobs = []; sent.length = 0
  files.ok = [{ path: 'src/apps/plants/Page.tsx', text: 'new' }]
})

it('saves an app in one go, and leaves the rest to GitHub', async () => {
  await keep('plants', 'Plants')
  expect([refs, main, now().done]).toEqual([{ 'keep/plants': 'commit1' }, 'base', 'saved'])
  expect(now().says).toContain('You can close the app now')
  await soon()
  expect(sent).toEqual([{ type: 'kept', folder: 'plants', at: 'v1' }])
  ends('success', passed)
  await soon()
  expect([now(), testing.get(), sent.at(-1)]).toEqual([{ says: 'Kept, and ready on this iPhone.', done: 'ready' }, [], { type: 'tested', folder: 'plants', ok: true, why: '' }])
})
it('finds out how it went when Everything was closed in between', async () => {
  testing.set(() => [{ folder: 'plants', commit: 'commit1', told: true }])
  ends('failure', [{ id: 1, name: 'check', conclusion: 'failure' }, { id: 2, name: 'put', conclusion: 'skipped' }])
  void follow()
  await soon()
  expect([now().done, sent]).toEqual(['failed', [{ type: 'tested', folder: 'plants', ok: false, why: 'Page.tsx: broken' }]])
})
it.each([[false], [true]])('never saves twice when the line drops, also after GitHub did it: %s', async (after) => {
  drop = { at: /POST \/git\/refs$/, after, times: 1 }
  void keep('plants', 'Plants')
  await soon()
  expect([Object.keys(refs), now().done, made]).toEqual([['keep/plants'], 'saved', after ? 1 : 2])
  expect(testing.get()[0].commit).toBe(refs['keep/plants'])
})
it('goes on with what was not saved yet when you come back', async () => {
  testing.set(() => [{ folder: 'plants', name: 'Plants', made: 'commit7', tree: 'x' }])
  main = 'commit7' // It was on main before the phone knew.
  void follow()
  await soon()
  expect([made, testing.get()[0].commit]).toEqual([0, 'commit7'])
  testing.set(() => [])
  await soon(60_000)
  testing.set(() => [{ folder: 'plants', name: 'Plants' }])
  void follow()
  await soon()
  expect(refs).toEqual({ 'keep/plants': 'commit1' })
})
it('takes the same version once, and a newer one in its place', async () => {
  await keep('plants', 'Plants')
  await keep('plants', 'Plants')
  expect([made, refs]).toEqual([1, { 'keep/plants': 'commit1' }])
  files.ok = [{ path: 'src/apps/plants/Page.tsx', text: 'newer' }]
  drop = { at: /GET \/git\/ref\/heads\/main/, after: false, times: 1 }
  void keep('plants', 'Plants')
  await soon()
  // The one before it is never mistaken for this one.
  expect(refs).toEqual({ 'keep/plants': 'commit2' })
  expect(testing.get()[0].commit).toBe('commit2')
})
it('says so when there is nothing to keep, when it waits, and when the line stays away', async () => {
  files.ok = []
  await keep('plants', 'Plants')
  expect([now().done, refs, testing.get()]).toEqual(['waits', {}, []])
  files.ok = [{ path: 'src/kit/ui.tsx', text: 'x' }]
  await keep('plants', 'Plants')
  expect([now().done, now().says]).toEqual(['failed', 'The server wanted to change something outside this app, so nothing was kept.'])
  files.ok = [{ path: 'src/apps/plants/Page.tsx', text: 'new' }]
  drop = { at: /./, after: false, times: 99 }
  void keep('plants', 'Plants')
  await soon()
  expect([now(), testing.get()]).toEqual([{ says: 'The connection was lost. Try again.', done: 'failed' }, []])
  drop = null
  ends('success', passed.map((j) => ({ ...j, conclusion: { send: 'skipped', waits: 'success' }[j.name] ?? j.conclusion })))
  void keep('plants', 'Plants')
  await soon()
  expect(now()).toEqual({ says: 'Kept. It comes to your iPhone with the next tested version.', done: 'waits' })
})
it('reads what an older version of Everything remembered', () => {
  expect([remembered(null), remembered({ folder: 'plants', commit: 'a' })]).toEqual([[], [{ folder: 'plants', commit: 'a', told: true }]])
})
