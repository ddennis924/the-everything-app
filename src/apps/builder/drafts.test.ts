import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { check } from './check'
import { frames, ready } from '../../kit/widgetData'
import type { Widgets } from '../../kit/widgets'
import { open, run, type Packed } from './run'

vi.mock('./Overlay', () => ({ Overlay: () => null }))

it('lets real drafts through, with movement and drawings', () => {
  const drafts = JSON.parse(readFileSync('.maestro/drafts.json', 'utf8')) as Record<string, { files: Record<string, { code: string }> }>
  expect(drafts.counter.files['./Counter.tsx'].code).toContain('_worklet_')
  for (const [name, d] of Object.entries(drafts)) for (const [file, { code }] of Object.entries(d.files)) expect(() => check(code), `${name} ${file}`).not.toThrow()
})
it('draws the widgets of a draft, with what it saved', async () => {
  const { toolsFor } = await import('./tools'), { widget } = JSON.parse(readFileSync('.maestro/drafts.json', 'utf8')) as Record<string, Packed>
  const opened = open(widget, toolsFor('plants')), store = opened('./store.ts')!.store as { get: () => object; set: (f: (d: object) => object) => void }
  store.set((d) => ({ ...d, title: 'Ferns' }))
  const [pots] = ready({ app: 'plants', name: 'Plants', widgets: opened('./widgets.ts')!.widgets as Widgets, data: store.get(), link: () => 'x' }, frames(393), (e) => { throw e })
  expect(Object.keys(pots.at[0].looks)).toEqual(['small', 'medium', 'large', 'circle', 'wide'])
  expect(JSON.stringify(pots.at[0].looks.small)).toContain('Ferns')
  expect(opened('./gone.ts')).toBe(null)
})
it('runs each page Claude drew, and never lets the app use one', async () => {
  const pages = JSON.parse(readFileSync('.maestro/pages.json', 'utf8')) as (Packed & { id: string })[]
  for (const { files } of pages) for (const { code } of Object.values(files)) expect(() => check(code)).not.toThrow()
  const { pack, packPages } = createRequire(import.meta.url)('../../../builder/pack.cjs') as { pack: (root: string, app: string) => Packed; packPages: (root: string, app: string, had?: object) => { pages: Record<string, Packed & { rev: string; title: string; note: string }>; bad: string[] } }
  const root = mkdtempSync(join(tmpdir(), 'pages-')), home = join(root, 'src/apps/demo')
  mkdirSync(join(home, 'pages/parts'), { recursive: true })
  writeFileSync(join(home, 'one.ts'), 'export const one = 1\n')
  writeFileSync(join(home, 'pages/parts/two.ts'), 'export const two = 2\n')
  writeFileSync(join(home, 'pages/start.tsx'), "// A start | Look here\nimport { one } from '../one'\nimport { two } from './parts/two'\nexport default () => one + two\n")
  writeFileSync(join(home, 'pages/gone.tsx'), '')
  const { pages: first, bad } = packPages(root, 'demo')
  expect([Object.keys(first), bad, first.start.title, first.start.note]).toEqual([['start'], [], 'A start', 'Look here'])
  expect(run(first.start, {}, './pages/start.tsx')()).toBe(3)
  // The app moves on, and a page that was drawn before stays what it was.
  rmSync(join(home, 'one.ts'))
  expect(packPages(root, 'demo', first)).toEqual({ pages: first, bad: [] })
  writeFileSync(join(home, 'Page.tsx'), "import { two } from './pages/parts/two'\nexport default () => two\n")
  expect(() => pack(root, 'demo')).toThrow('may not use anything in pages/')
  rmSync(root, { recursive: true })
})
it('can open every app that says the builder can', async () => {
  const { pack } = createRequire(import.meta.url)('../../../builder/pack.cjs') as { pack: (root: string, app: string) => Packed }
  const { apps } = await import('../index')
  const { toolsFor } = await import('./tools')
  const mine = apps.filter((a) => a.page || a.trial).map((a) => a.folder)
  for (const folder of mine) {
    const { files } = pack(process.cwd(), folder), known = toolsFor(folder)
    for (const [file, { code, uses }] of Object.entries(files)) {
      expect(() => check(code), `${folder} ${file}`).not.toThrow()
      for (const u of Object.values(uses)) if (!u.startsWith('./') && !u.startsWith('@babel/runtime/helpers/')) expect(Object.keys(known), `${folder} ${file}`).toContain(u)
    }
  }
}, 30_000)
it('passes exports along from one file to another', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync } = await import('node:fs'), { tmpdir } = await import('node:os'), { join } = await import('node:path')
  const { pack } = createRequire(import.meta.url)('../../../builder/pack.cjs') as { pack: (root: string, app: string) => Packed }
  const root = mkdtempSync(join(tmpdir(), 'along-')), home = join(root, 'src/apps/demo')
  mkdirSync(home, { recursive: true })
  writeFileSync(join(home, 'a.ts'), "export const one = 1\nexport function two() { return 2 }\nexport default 9\n")
  writeFileSync(join(home, 'b.ts'), "export * from './a'\nexport { one as uno } from './a'\nexport const three = 3\nexport const test = process.env.EXPO_PUBLIC_X ?? 'none'\n")
  writeFileSync(join(home, 'Page.tsx'), "import * as b from './b'\nimport { one, uno, two, three, test } from './b'\nexport default () => [one, uno, two(), three, test, 'default' in b]\n")
  expect(run(pack(root, 'demo'), {})()).toEqual([1, 1, 2, 3, 'none', false])
})
it('runs next to a name the phone keeps for itself', () => {
  // Hermes has such a name, and says no when code uses it for something of its own. `let` is one in every engine.
  const real = globalThis as Record<string, unknown>
  real.let = real.somethingElse = 1
  try {
    const page = (code: string) => run({ files: { './Page.tsx': { code: `exports.default = function () { ${code} }`, uses: {} } } }, {})
    expect(page('return 5')()).toBe(5)
    expect(() => page('return $SHBuiltin')).toThrow('may not use $SHBuiltin')
  } finally {
    delete real.let
    delete real.somethingElse
  }
})
it('knows what Undo goes back to', async () => {
  const { before, hear, nothing } = await import('./core'), v = (id: string, more = {}) => ({ id, what: id, at: 0, ...more })
  const versions = [v('a', { empty: true }), v('b', { from: 'a' }), v('c', { from: 'b' }), v('d', { from: 'b' })]
  expect(before({ versions, at: 'b' })).toBeNull()
  // C was undone before D was made, so D came from B.
  expect(before({ versions, at: 'd' })?.id).toBe('b')
  expect(before({ versions, at: null })).toBeNull()
  const said = { id: 1, who: 'you' as const, text: 'Hi', at: 0, waiting: true as const }
  const l = hear({ ...nothing, app: { folder: 'x', name: 'X', chat: [said], versions, at: 'd', busy: '', draft: null } }, { type: 'heard', folder: 'x', id: 1 })
  expect(l.app!.chat[0].waiting).toBeUndefined()
})
it('takes a question with its answers out of what Claude says', async () => {
  const { asked } = await import(/* @vite-ignore */ `${process.cwd()}/builder/agent.mjs`) as { asked: (t: string) => { text: string; options?: string[] } }
  expect(asked('Here it is.\nASK: Which one? | A | B')).toEqual({ text: 'Here it is.\n\nWhich one?', options: ['A', 'B'] })
  expect(asked('ASK: What is it called?')).toEqual({ text: 'What is it called?' })
  expect(asked('Just words')).toEqual({ text: 'Just words' })
})
it('forgets what you do in an old version', async () => {
  const { placeFor, placeToLook } = await import('./store')
  placeFor('looker').set('looker', 'now')
  const look = placeToLook('looker')
  expect(look.get('looker')).toBe('now')
  look.set('looker', 'spoiled')
  expect(look.get('looker')).toBe('spoiled')
  expect(placeFor('looker').get('looker')).toBe('now')
  expect(() => look.set('bucketwise', 'x')).toThrow('its own data')
})
it('tells what you said in the Claude app from what you said here', async () => {
  const { claude } = await import(/* @vite-ignore */ `${process.cwd()}/builder/agent.mjs`) as { claude: (a: object, on: object) => { say: (t: string) => void; stop: () => void } }
  const dir = mkdtempSync(join(tmpdir(), 'agent-')), command = join(dir, 'claude')
  mkdirSync(join(dir, 'node_modules'))
  // Plays Claude Code: answers the request for the Claude app, repeats what it reads, and hears something from the phone in between.
  writeFileSync(command, `#!/usr/bin/env node
const out = (m) => console.log(JSON.stringify(m))
require('readline').createInterface({ input: process.stdin }).on('line', (l) => {
  const m = JSON.parse(l)
  if (m.type === 'control_request') return out({ type: 'control_response', response: { subtype: 'error', request_id: m.request_id, error: 'Not signed in' } })
  out({ ...m, isReplay: true, origin: { kind: 'human' } })
  out({ type: 'user', isReplay: true, uuid: 'other', origin: { kind: 'human' }, message: { content: 'From the Claude app' } })
  out({ type: 'result', is_error: false })
})`, { mode: 0o755 })
  const said: string[] = []
  await new Promise<void>((good, bad) => {
    const it = claude({ cwd: dir, folder: 'x', name: 'X', session: 's', command }, { heard: (t: string) => said.push(`heard ${t}`), typed: (t: string) => said.push(`typed ${t}`), end: () => { it.stop(); good() }, gone: (e: string) => bad(new Error(e)) })
    it.say('From here')
  })
  expect(said).toEqual(['heard From here', 'typed From the Claude app'])
  rmSync(dir, { recursive: true, force: true })
})
