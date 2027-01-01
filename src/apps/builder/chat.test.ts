import { expect, it } from 'vitest'
import { asked, doing, RULES, soFar } from '../../../builder/agent.mjs'
import { rules } from './ai'
import { confirmed, empty, hear, nothing, sets, unfinished, type Drawn, type Entry, type Live, type Open } from './core'
import { drawn, fit, isDot, trace } from './marks'
import { change, post, unsent, unsentFor } from './unsent'
import { blocks, inShort, lasting, plain } from './words'

const app: Open = { folder: 'plants', name: 'Plants', chat: [], versions: [], at: null, busy: '', draft: null }
const entry = (id: number, who: Entry['who'], more: Partial<Entry> = {}): Entry => ({ id, who, text: 'Hi', at: 0, ...more })

it('shows what Claude does and says while it works, and puts it away after', () => {
  let l: Live = { ...nothing, app }
  l = hear(l, { type: 'busy', folder: 'plants', busy: 'Thinking', going: 5000 }, 20_000)
  expect(l.app?.since).toBe(15_000)
  l = hear(l, { type: 'steps', folder: 'plants', steps: ['Looking around'] })
  l = hear(l, { type: 'part', folder: 'plants', text: 'I made' })
  expect(l.app).toMatchObject({ busy: 'Thinking', steps: ['Looking around'], part: 'I made' })
  l = hear(l, { type: 'chat', folder: 'plants', entry: entry(1, 'you') })
  expect(l.app?.part).toBe('I made')
  l = hear(l, { type: 'chat', folder: 'plants', entry: entry(2, 'claude', { steps: ['Looking around'] }) })
  expect(l.app).toMatchObject({ steps: [], part: '' })
  l = hear(l, { type: 'made', folder: 'plants', id: 2, made: 'v1' })
  expect(l.app?.chat[1].made).toBe('v1')
})
it('puts what Claude drew in sets, and leads to it', () => {
  const page = (id: string, set: number): Drawn => ({ id, rev: id, title: id, note: '', set, what: `Set ${set}`, at: 0, files: {} })
  let l = hear({ ...nothing, app: { ...app, chat: [entry(1, 'claude')] } }, { type: 'pages', folder: 'plants', pages: [page('c', 2), page('a', 1), page('b', 1)] })
  l = hear(l, { type: 'showed', folder: 'plants', id: 1, shows: ['c'] })
  expect(l.app?.chat[0].shows).toEqual(['c'])
  expect(sets(l.app!.pages!).map((s) => [s.what, s.pages.length])).toEqual([['Set 2', 1], ['Set 1', 2]])
  // A phone without the tab gets a Claude that doesn't draw on it.
  expect([RULES('plants', 'Plants'), RULES('plants', 'Plants', [])].map((r) => r.includes('pages/'))).toEqual([false, true])
  expect(doing('Write', { file_path: '/x/plants/pages/1-start.tsx' })).toBe('Drawing a page')
})
it('works with a server that knows none of this', () => {
  let l = hear(nothing, { type: 'apps', apps: [] })
  expect(l.can).toEqual([])
  l = hear(l, { type: 'app', ...app, busy: 'Thinking' }, 1000)
  l = hear(l, { type: 'busy', folder: 'plants', busy: 'Changing the screen' }, 9000)
  expect(l.app?.since).toBe(1000)
  expect(hear(l, { type: 'busy', folder: 'plants', busy: '' }).app?.busy).toBe('')
})
it('reads the marks Claude writes with', () => {
  expect(blocks('## Done\nI made **two** changes:\n- the `fern`\n  1. *small*\n\nSee [this](https://a.b).')).toEqual([
    { kind: 'heading', bits: [{ text: 'Done' }] },
    { kind: 'text', bits: [{ text: 'I made ' }, { text: 'two', bold: true }, { text: ' changes:' }] },
    { kind: 'item', mark: '•', deep: 0, bits: [{ text: 'the ' }, { text: 'fern', code: true }] },
    { kind: 'item', mark: '1.', deep: 1, bits: [{ text: 'small', italic: true }] },
    { kind: 'text', bits: [{ text: 'See ' }, { text: 'this', link: 'https://a.b' }, { text: '.' }] },
  ])
  expect(blocks('```\na * b\n\n# c\n```')).toEqual([{ kind: 'code', text: 'a * b\n\n# c' }])
  expect(blocks('2 * 3 * 4 and snake_case_name')).toEqual([{ kind: 'text', bits: [{ text: '2 * 3 * 4 and snake_case_name' }] }])
  expect(blocks('[bad](javascript:x)')).toEqual([{ kind: 'text', bits: [{ text: '[bad](javascript:x)' }] }])
  expect(plain('**Done.** Have a look.\n- one')).toBe('Done. Have a look. one')
})
it('shows a mark that is not closed yet as if it were', () => {
  expect(blocks('It is **ve', true)).toEqual([{ kind: 'text', bits: [{ text: 'It is ' }, { text: 've', bold: true }] }])
  expect(blocks('It is **', true)).toEqual([{ kind: 'text', bits: [{ text: 'It is' }] }])
})
it('says in short what was done, and for how long', () => {
  expect(inShort(['A', 'B', 'A', 'C'])).toBe('C and 2 more')
  expect(inShort(['A'])).toBe('A')
  expect([lasting(900), lasting(61_000)]).toEqual(['0s', '1m 1s'])
})
it('takes questions and ideas out of what Claude says, and never shows half of one', () => {
  expect(asked('Done.\nNEXT: Add photos | Sway')).toEqual({ text: 'Done.', next: ['Add photos', 'Sway'] })
  expect(asked('Hm.\nASK: Which? | A | B')).toEqual({ text: 'Hm.\n\nWhich?', options: ['A', 'B'] })
  expect(asked('Hm.\nASK: Which? | A | B\nNEXT: C')).toEqual({ text: 'Hm.\n\nWhich?', options: ['A', 'B'] })
  for (const end of ['A', 'ASK', 'NEXT: Add', 'ASK: Which? | A']) expect(soFar(`Done.\n${end}`), end).toBe('Done.')
  expect(soFar('Done. A')).toBe('Done. A')
  // What needs a native part becomes a link to a Claude that can add it.
  const need = asked('Done.\nNEED: Apple Health | Read my steps (each day).\nNEXT: Add photos', 'Orbit'), link = /^Done\.\n\n\[Add Apple Health to Everything\]\((\S+)\)$/.exec(need.text)![1]
  expect(need.next).toEqual(['Add photos'])
  expect(link).not.toMatch(/[()]/)
  expect(Object.fromEntries(new URL(link).searchParams)).toEqual({ q: expect.stringMatching(/Apple Health.*Orbit.*Read my steps \(each day\)\./), repo: 'ddennis924/the-everything-app' })
  expect(blocks(need.text).flatMap((b) => ('bits' in b ? b.bits : [])).at(-1)).toMatchObject({ text: 'Add Apple Health to Everything', link })
  for (const end of ['NEED', 'NEED: Apple']) expect(soFar(`Done.\n${end}`), end).toBe('Done.')
  expect(asked('NEED: Bluetooth').text).toMatch(/^\[Add Bluetooth/)
})
it('tells in plain words what Claude does', () => {
  expect(['Page.tsx', 'core.ts', 'core.test.ts', 'Fern.tsx'].map((f) => doing('Edit', { file_path: `/x/${f}` }))).toEqual(['Changing the screen', 'Changing how it works', 'Writing a test', 'Changing Fern'])
})
it('lets you ask for another Claude, and take it back', () => {
  const b = rules.actions.choose_model.run(empty, { model: 'Opus' })
  expect(b).toMatchObject({ model: 'Opus', effort: 'Automatic' })
  expect(rules.lines(empty, b)).toEqual([{ what: 'Claude that builds', was: 'Automatic', now: 'Opus' }])
  expect(rules.restore(empty)(b)).toEqual(empty)
})
it('makes a smooth line of what your finger did, and a number of a tap', () => {
  expect(trace([[0, 0], [10, 0], [20, 10]])).toBe('M0 0Q10 0 15 5L20 10')
  expect(isDot({ color: 'red', points: [[5, 5], [7, 6]] })).toBe(true)
  expect(drawn([{ color: 'red', points: [[1, 1]] }, { color: 'red', points: [[0, 0], [50, 0]] }, { color: 'blue', points: [[9, 9]] }]).map((m) => ('label' in m ? m.label : m.path))).toEqual(['1', 'M0 0L50 0', '2'])
  expect(fit({ width: 100, height: 200 }, { width: 300, height: 400 })).toEqual({ x: 50, y: 0, width: 200, height: 400 })
})
it('keeps what you typed and drew until it went', () => {
  change('plants', { text: ' Move this ', photos: ['a'] })
  expect(post('plants', () => false)).toBe(false)
  expect(unsentFor(unsent.get(), 'plants').photos).toEqual(['a'])
  const went: unknown[] = []
  expect(post('plants', (...what) => { went.push(what); return true })).toBe(true)
  expect(went).toEqual([['Move this', { photos: ['a'], plan: false }]])
  expect(unsentFor(unsent.get(), 'plants').text).toBe('')
  expect(post('plants', () => true)).toBe(false)
})
it('knows which words the server has', () => {
  const all = [{ mid: 'a', folder: 'plants', text: 'A' }, { mid: 'b', folder: 'plants', text: 'B' }]
  expect(confirmed(all, { type: 'chat', folder: 'plants', entry: entry(1, 'you', { mid: 'a' }) })).toEqual([all[1]])
  expect(confirmed(all, { type: 'app', ...app, chat: [entry(1, 'you', { mid: 'b' })] })).toEqual([all[0]])
  expect(confirmed(all, { type: 'busy', folder: 'plants', busy: '' })).toEqual(all)
})

it('shows an app once, also while you change one you kept', () => {
  const drafts = [{ folder: 'orbit' }, { folder: 'hydra' }]
  expect(unfinished(drafts, ['bucketwise'])).toEqual(drafts)
  expect(unfinished(drafts, ['bucketwise', 'orbit'])).toEqual([{ folder: 'hydra' }])
})
