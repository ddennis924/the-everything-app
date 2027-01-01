import { readdirSync, readFileSync } from 'node:fs'
import { expect, it, vi } from 'vitest'
import { NOT_FOR_APPS, TOOLBOX } from '../../kit/toolbox'
import { allowed, hear, listed, nothing, readCode, type Card, type Open } from './core'
import { register } from '../../../builder/apps.mjs'

vi.mock('./Overlay', () => ({ Overlay: () => null }))
const { group, toolsFor } = await import('./tools')
const { openable } = await import('../../kit/app')
const { forgetDraft, handOver, placeFor } = await import('./store')
const { storage } = await import('../../kit/storage')

it('gives a draft exactly the toolbox and the kit', () => {
  const kit = readdirSync('src/kit').filter((f) => !/\.(test|web)\./.test(f) && !['testing.ts', 'toolbox.ts', 'AppLayout.tsx', 'Trouble.tsx'].includes(f)).map((f) => f.replace(/\.tsx?$/, '')).filter((f) => !NOT_FOR_APPS.includes(f))
  expect(Object.keys(toolsFor('demo')).sort()).toEqual([...TOOLBOX, ...kit.map((k) => `kit/${k}`)].sort())
})
it('gives a draft its own copy of shared parts, and lists it cannot change', async () => {
  const memo = Symbol.for('react.memo'), draw = () => null, Button = { $$typeof: memo, type: { $$typeof: Symbol.for('react.forward_ref'), render: draw } }, look = { $$typeof: Symbol.for('react.context') }
  const mine = group({ get Button() { return Button }, look, draw })
  expect(mine).toEqual({ Button, look, draw })
  expect([mine.Button === Button, mine.Button.type === Button.type, mine.look === look]).toEqual([false, false, true]) // A context only works as itself.
  const { MONTHS } = await import('../../kit/date')
  expect(() => (toolsFor('demo')['kit/date']() as { MONTHS: string[] }).MONTHS.reverse()).toThrow()
  expect(MONTHS[0]).toBe('January')
})
it('keeps a draft to its own data, on a copy', () => {
  storage.set('money', 'secret')
  storage.set('demo', 'real')
  const place = placeFor('demo')
  expect(() => place.get('money')).toThrow('its own data')
  expect(() => place.set('demoted', 'x')).toThrow('its own data')
  expect(place.get('demo')).toBe(null) // Not said to be one the builder may open.
  openable.set(() => ['demo'])
  expect(place.get('demo')).toBe('real')
  place.set('demo', 'tried')
  expect([place.get('demo'), storage.get('demo')]).toEqual(['tried', 'real'])
  handOver('demo') // It is already here, so its own data stays.
  expect(storage.get('demo')).toBe('real')
  expect(placeFor('money').get('money')).toBe(null)
})
it('lets a new app take its data along once, and never over what is there', () => {
  openable.set(() => [])
  placeFor('fresh').set('fresh', 'mine')
  placeFor('fresh').set('fresh.more', 'too')
  handOver('fresh')
  expect([storage.get('fresh'), storage.get('fresh.more')]).toEqual(['mine', 'too'])
  expect(placeFor('fresh').get('fresh')).toBe('mine')
  placeFor('fresh').set('fresh', 'trying')
  forgetDraft('fresh')
  expect(placeFor('fresh').get('fresh')).toBe('mine')
})
it('adds an app to the lists the way the server does', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync } = await import('node:fs'), { tmpdir } = await import('node:os'), { join } = await import('node:path')
  const root = mkdtempSync(join(tmpdir(), 'lists-'))
  mkdirSync(join(root, 'src/apps/plants'), { recursive: true })
  writeFileSync(join(root, 'src/apps/plants/app.json'), '{"name":"Plant care"}')
  const was = Object.fromEntries((['index.ts', 'rules.ts'] as const).map((f) => [f, readFileSync(`src/apps/${f}`, 'utf8')]))
  for (const f of ['index.ts', 'rules.ts']) writeFileSync(join(root, 'src/apps', f), was[f])
  register(root, 'plants')
  for (const f of ['index.ts', 'rules.ts'] as const) {
    const now = readFileSync(join(root, 'src/apps', f), 'utf8')
    expect(now).not.toBe(was[f])
    expect(listed(f, was[f], 'plants', 'Plant care')).toBe(now)
    expect(listed(f, now, 'plants', 'Plant care')).toBe(now)
    expect(listed(f, now, 'plants', 'Ferns')).toBe(now.replace('"Plant care"', 'Ferns'))
    expect(listed(f, now.replace('"Plant care"', 'Everything'), 'plants', 'Plant care')).toBe(now)
  }
})
it('lets a finished app change only its own files and the lists', () => {
  for (const p of ['src/apps/plants/Page.tsx', 'src/app/plants/index.tsx', 'src/apps/index.ts', 'src/apps/rules.ts', 'supabase/functions/everything/index.ts']) expect(allowed('plants', p), p).toBe(true)
  for (const p of ['src/apps/plantsx/a.ts', 'src/apps/bucketwise/ai.ts', 'src/apps/plants/../bucketwise/ai.ts', '.github/workflows/update.yml', 'package.json', 'src/kit/ui.tsx', 'src/apps/apps.test.ts', '/src/apps/plants/a.ts']) expect(allowed('plants', p), p).toBe(false)
  expect(allowed('../..', 'src/apps/../../x')).toBe(false)
})
it('reads a connection code, and only sends keys over a safe line', () => {
  const code = (d: object) => `evb1.${Buffer.from(JSON.stringify(d)).toString('base64url')}`, k = 'k'.repeat(32)
  expect(readCode(`Your code:\n ${code({ u: 'wss://box.example:8010', k, p: 'pass' })}`)).toEqual({ url: 'wss://box.example:8010', key: k, pass: 'pass' })
  for (const bad of ['', 'evb1.xx', code({ u: 'ws://box.example', k }), code({ u: 'https://box.example', k }), code({ u: 'wss://box.example', k: 'short' })]) expect(readCode(bad), bad).toBe(null)
})
it('makes one picture of what the server says', () => {
  const app: Open = { folder: 'plants', name: 'Plants', chat: [], versions: [], at: null, busy: '', draft: null }
  const card: Card = { folder: 'plants', name: 'Plants', symbol: 'leaf', color: '#000000', draft: true }, entry = { id: 1, who: 'you' as const, text: 'Hi', at: 0 }
  let l = hear(hear(nothing, { type: 'apps', apps: [card] }), { type: 'app', ...app })
  l = hear(hear(l, { type: 'chat', folder: 'plants', entry }), { type: 'chat', folder: 'plants', entry })
  expect(l.app?.chat).toEqual([entry])
  expect(hear(l, { type: 'busy', folder: 'other', busy: 'x' })).toBe(l)
  expect(hear(l, { type: 'sorry', about: 'keep', message: 'No' }).sorry).toBe('No')
})
