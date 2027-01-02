import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { runInNewContext } from 'node:vm'
import { expect, it } from 'vitest'
import type { App } from './app'
import { ahead, clean, draftOf, frames, moments, opens, pictures, ready, together } from './widgetData'
import type { Drawing, Widget } from './widgets'

const at = (day: number, hour: number, minute = 0) => new Date(2027, 0, day, hour, minute)
const dot: Drawing = { says: 'A dot', show: { shape: 'circle', color: '#ff0000', w: 20, h: 20 } }

it('keeps only what a drawing may have, and says what is wrong', () => {
  const bad = (show: unknown, more = {}) => () => clean({ says: '', show, ...more } as Drawing)
  expect(clean({ ...dot, tap: 'ask', extra: 1, show: { ...dot.show, code: 'x' } } as unknown as Drawing)).toEqual({ ...dot, tap: 'ask' })
  expect(clean({ says: 'x', show: { text: 'Hi', size: 9000, at: [-9000, 3] } }).show).toEqual({ text: 'Hi', size: 200, at: [-500, 3] })
  expect(bad({ text: 'Hi', color: 'red' })).toThrow('red is not a color')
  expect(bad({ text: 'Hi', size: NaN })).toThrow('size is not a number')
  expect(bad({ picture: 'file:///var/mobile/secret' })).toThrow('PNG or JPEG')
  expect(bad({ picture: `data:image/png;base64,${'A'.repeat(600_000)}` })).toThrow('over 400 KB')
  expect(bad({})).toThrow('none of the things')
  expect(bad({ row: [null] })).toThrow('missing')
  expect(bad({ row: Array(400).fill({ space: true }) })).toThrow('more than 300')
  const loop: { row: unknown[] } = { row: [] }
  loop.row.push(loop)
  expect(bad(loop)).toThrow('too deep')
  expect(() => clean(null as never)).toThrow('no drawing')
})
it('draws ahead, and leaves out what looks the same', () => {
  const now = at(1, 20, 30)
  expect(moments([21], now).slice(0, 4)).toEqual([now, at(1, 21), at(2, 0), at(2, 21)])
  expect(moments([], now)).toHaveLength(8)
  const w: Widget<{ n: number }> = { name: 'Day', hours: [21], draw: (d, t, { size }) => (size === 'small' ? { says: `${d.n} ${t.getDate() > 1}`, show: { space: true } } : null) }
  const all = ahead(w, { n: 3 }, frames(393), now)
  expect(all.map((a) => [new Date(a.time), a.looks.small?.says])).toEqual([[now, '3 false'], [at(2, 0), '3 true']])
  expect(Object.keys(all[0].looks)).toEqual(['small'])
})
it('puts the widgets of all apps on one line of time', () => {
  const r = (id: string, ...times: number[]) => ({ id, app: id, name: id, link: id, at: times.map((time) => ({ time, looks: { small: { ...dot, says: `${id}${time}` } } })) })
  const says = together([r('a', 10, 30), r('b', 5, 20)], 10).map((m) => [m.time, ...Object.values(m.all).map((x) => x.looks.small!.says)])
  expect(says).toEqual([[10, 'a10', 'b5'], [20, 'a10', 'b20'], [30, 'a30', 'b20']])
  expect(together([], 10)).toEqual([{ time: 10, all: {} }])
})
it('goes on with the other widgets when one goes wrong', () => {
  const said: string[] = [], widgets = { bad: { name: 'Bad', draw: () => { throw new Error('Oops') } }, good: { name: 'Good', draw: () => dot } }
  expect(ready({ app: 'plants', name: 'Plants', widgets, data: {}, link: () => 'x' }, frames(390), (e) => said.push((e as Error).message)).map((r) => r.id)).toEqual(['plants.good'])
  expect(said).toEqual(['Oops'])
})
it('knows how big a widget is on each iPhone', () => {
  expect(frames(320)[0].w).toBe(141)
  expect(frames(402)[0]).toEqual({ size: 'small', w: 158, h: 158 })
  expect(frames(440)[1]).toEqual({ size: 'medium', w: 364, h: 170 })
})
it('finds pictures wherever they are', () => {
  const d: Drawing = { says: '', show: { layers: [{ row: [{ picture: 'a' }] }, { column: [{ picture: 'b' }, { text: 'c' }] }] } }
  expect(pictures(d, (p) => `${p}!`).show).toEqual({ layers: [{ row: [{ picture: 'a!' }] }, { column: [{ picture: 'b!' }, { text: 'c' }] }] })
})
it('opens the app a widget belongs to, and the builder for an unfinished one', () => {
  const apps = [{ folder: 'plants', open: '/plants' }] as unknown as App[]
  expect([opens('plants', apps), opens(draftOf('plants'), apps), opens('gone', apps)]).toEqual(['/plants', '/builder/plants', '/'])
})

/** iOS runs the layout as text, with nothing around it. So here it gets only the names it imports from Expo's parts. */
function layout() {
  const need = createRequire(import.meta.url), babel = need('@babel/core') as { transformSync: (code: string, how: object) => { code: string } }
  const source = readFileSync('src/kit/onHome.tsx', 'utf8')
  const { code } = babel.transformSync(source, { filename: `${process.cwd()}/src/kit/onHome.tsx`, babelrc: false, configFile: false, presets: [[need.resolve('babel-preset-expo'), {}]], caller: { name: 'metro', bundler: 'metro', platform: 'ios', engine: 'hermes', isDev: false, supportsStaticESM: true } })
  const names = [...source.matchAll(/import \{([^}]*)\} from '@expo\/ui\/swift-ui(?:\/modifiers)?'/g)].map((m) => m[1].split(',').map((n) => n.trim()))
  const jsx = (type: unknown, props: object) => ({ type, ...props })
  const scope = { ...Object.fromEntries([...names[0].map((n) => [n, n]), ...names[1].map((n) => [n, (...a: unknown[]) => [n, ...a]])]), _jsx: jsx, _jsxs: jsx }
  const text = runInNewContext(/var AppWidget\s*=\s*(`[\s\S]*?[^\\]`)/.exec(code)![1]) as string
  return (all: object, env: object) => JSON.stringify((runInNewContext(`(${text})`, scope) as (p: object, e: object) => unknown)({ json: JSON.stringify(all) }, { configuration: {}, colorScheme: 'light', widgetFamily: 'systemSmall', ...env }))
}
it('draws on the Home Screen without anything from the app', () => {
  const draw = layout(), all = { 'plants.a': { link: 'everything:///widget?app=plants', looks: { small: { ...dot, back: ['#aaaaaa', '#bbbbbb'], tap: 'ask me' } } }, 'ferns.b': { link: 'x', looks: { small: { says: 'Fern', show: { column: [{ text: 'Fern' }, { symbol: 'leaf' }, { picture: 'file:///a.png' }, { row: [{ space: true }, { shape: 'box', round: 4, line: 2, color: '#123456' }] }] } } } } }
  const first = draw(all, {})
  for (const part of ['#ff0000', '#aaaaaa', 'everything:///widget?app=plants&tap=ask%20me', 'A dot']) expect(first).toContain(part)
  expect(draw(all, { colorScheme: 'dark' })).toContain('#bbbbbb')
  const fern = draw(all, { configuration: { show: 'draft:ferns.b' } })
  for (const part of ['Fern', 'leaf', 'file:///a.png', '#123456']) expect(fern).toContain(part)
  expect(draw(all, { widgetFamily: 'systemLarge' })).toContain('Not made for this size')
  expect(draw(all, { configuration: { show: 'gone.c' } })).toContain('Edit Widget')
  expect(draw({}, {})).toContain('None of your apps')
})
