import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { expect, it, vi } from 'vitest'
import { check } from './check'
import { run, type Packed } from './run'

vi.mock('./Overlay', () => ({ Overlay: () => null }))

it('lets real drafts through, with movement and drawings', () => {
  const drafts = JSON.parse(readFileSync('.maestro/drafts.json', 'utf8')) as Record<string, { files: Record<string, { code: string }> }>
  expect(drafts.counter.files['./Counter.tsx'].code).toContain('_worklet_')
  for (const [name, d] of Object.entries(drafts)) for (const [file, { code }] of Object.entries(d.files)) expect(() => check(code), `${name} ${file}`).not.toThrow()
})
it('can open every app that says the builder can', async () => {
  const { pack } = createRequire(import.meta.url)('../../../builder/pack.cjs') as { pack: (root: string, app: string) => Packed }
  const { apps } = await import('../index')
  const { toolsFor } = await import('./tools')
  const mine = apps.filter((a) => a.page).map((a) => a.folder)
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
