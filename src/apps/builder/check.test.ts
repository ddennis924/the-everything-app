import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { check } from './check'
import { covered, run, type Packed } from './run'

const { pack } = createRequire(import.meta.url)('../../../builder/pack.cjs') as { pack: (root: string, app: string) => Packed }

/** An app of these files, packed the way the server does it. */
function packed(files: Record<string, string> | string): Packed {
  const root = mkdtempSync(join(tmpdir(), 'draft-'))
  mkdirSync(join(root, 'src/apps/toy'), { recursive: true })
  for (const [name, text] of Object.entries(typeof files === 'string' ? { 'Page.tsx': files } : files)) writeFileSync(join(root, 'src/apps/toy', name), text)
  return pack(root, 'toy')
}
const shared = { create: (x: unknown) => x, deep: { a: 1 } }
const tools = {
  react: () => ({ useState: (x: unknown) => [x, () => {}] }),
  'react-native': () => ({ StyleSheet: shared, View: 'View' }),
  'react/jsx-runtime': () => ({ jsx: (type: unknown, props: object) => ({ type, props }), jsxs: (type: unknown, props: object) => ({ type, props }) }),
  'react-native-reanimated': () => ({ useAnimatedStyle: (f: { __initData: { code: string } }) => f, useSharedValue: (value: unknown) => ({ value }), withSpring: (x: unknown) => x }),
}
/** What a page returns when it is drawn. */
const draw = (files: Record<string, string> | string) => run(packed(files), tools)() as any
/** Runs lines inside a page. */
const lines = (code: string) => draw(`import { StyleSheet } from 'react-native'\nexport default function Page() { ${code} }`)

it('runs an ordinary app, over more than one file', () => {
  const out = draw({
    'Page.tsx': `import { View, StyleSheet } from 'react-native'
import { useState } from 'react'
import { total, type Row } from './core'
import about from './app.json'
class Pile<T> { #items: T[] = []; static made = 0; add(x: T) { this.#items.push(x); return this } get size() { return this.#items.length } }
const s = StyleSheet.create({ box: { flex: 1 } })
export default function Page() {
  const [rows] = useState<Row[]>([{ n: 1 }, { n: 2 }]), by: Record<string, number> = {}, seen = new Map([['a', 1]])
  for (const [i, r] of rows.entries()) { by[\`row\${i}\`] = r.n; by.last = i }
  const { row0, ...rest } = by, key = 'row1', { [key]: second } = by
  let name = 'x'; name += 'y'
  outer: for (;;) { while (true) break outer }
  return <View style={s.box} data-all={{ total: total(rows), row0, rest, second, name, size: new Pile().add(1).size, seen: seen.get('a'), year: new Date(0).getUTCFullYear(), up: Math.max(1, 2), json: JSON.stringify({ a: [1] }), about: about.name, date: Array.isArray([]) }} />
}`,
    'core.ts': `export interface Row { n: number }
export const total = (rows: Row[]) => rows.reduce((a, r) => a + r.n, 0)`,
    'app.json': '{"name":"Toy"}',
  })
  expect(out.props['data-all']).toEqual({ total: 3, row0: 1, rest: { row1: 2, last: 1 }, second: 2, name: 'xy', size: 1, seen: 1, year: 1970, up: 2, json: '{"a":[1]}', about: 'Toy', date: true })
})

it('lets an app move, and guards the code that moves it', () => {
  const f = draw(`import { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
export default function Page() { const v = useSharedValue(2), all = [5, 6, 7], i = 1; return useAnimatedStyle(() => ({ opacity: withSpring(v.value), top: all[i] })) }`)
  expect(f()).toEqual({ opacity: 2, top: 6 })
  const moving = (0, eval)(check('(function(){let[a,b]=this.__closure;return a[_k(b)];})', true).replace(/;$/, '')) as (this: unknown) => unknown
  expect(moving.call({ __closure: [[5, 6], 1] })).toBe(6)
  expect(() => moving.call({ __closure: [() => {}, 'constructor'] })).toThrow('may not')
  expect(f.__initData.code).toContain('may not')
})

const refused = [
  'return globalThis', 'return global.expo', 'return (() => {}).constructor("return this")()', 'return [].map["constructor"]', 'return ({}).__proto__', 'const { constructor: F } = () => {}; return F',
  'const k = "constr" + "uctor"; return [][k]', 'const k = "constr" + "uctor"; const { [k]: F } = () => {}; return F', 'const k = { toString: () => "constructor" } as never; return (() => {})[k]',
  'let n = 0; const k = { toString: () => (n++ ? "constructor" : "length") } as never; return (() => {})[k]("return 1")()',
  'return (0, eval)("1")', 'return new Function("return 1")()', 'return Reflect', 'return new Proxy({}, {})', 'return import("react")', 'return XMLHttpRequest', 'return WebSocket', 'return document', 'return process.env', 'return nativeModuleProxy',
  'StyleSheet.create = () => {}', 'const s = StyleSheet; s.create = () => {}', 'const s = { ...{ StyleSheet } }; s.StyleSheet.deep.a = 2', '[StyleSheet.create] = [() => {}]', '({ a: StyleSheet.create } = { a: () => {} } as never)', 'for (StyleSheet.create of [() => {}] as never[]) ;', 'delete (StyleSheet as any).create', '(StyleSheet as any).deep.a++', 'Object.assign(StyleSheet, { create: 1 })',
  'JSON.parse = () => 1', 'Object.keys = () => []', 'Array.from = () => []', 'Date.now = () => 1', 'Promise.resolve = null as never', 'Math.random = () => 1', 'Object.assign(Array, { from: 1 })', 'JSON = 1 as never', 'fetch = 1 as never',
  'return Object.getPrototypeOf([])', 'Object.defineProperty({}, "a", { value: 1 })', 'return Object.getOwnPropertyDescriptors(Array)', 'return (Array as any).prototype', 'Object.assign(() => {}, { a: 1 })',
  'const f = () => {}; (f as any).__initData = { code: "x" }', 'return { __initData: { code: "x" } }', 'const _worklet_1_init_data = { code: "(function(){return globalThis})" }; return _worklet_1_init_data', 'const _worklet_1_init_data = JSON.parse("{}"); return 1',
  'const _worklet_1_init_data = { code: "(function(){let[a]=this.__closure;return this})" }', 'const _worklet_1_init_data = { code: "(function(){return a[b]})" }', 'function f([_worklet_1_init_data]: any) { return _worklet_1_init_data } return f([1])',
  'while (true) ;', 'for (;;) { const a = 1 }',
]
it.each(refused)('refuses: %s', (code) => {
  expect(() => lines(code)).toThrow(/may not|never ended|uses "|read only|not a function/)
  expect([shared.create('a'), shared.deep.a, JSON.parse('1'), Array.from('a').length, typeof Date.now()]).toEqual(['a', 1, 1, 1, 'number'])
})

it('covers up every name but those nothing may be called', () => {
  // The iPhone's JavaScript has a name like that, which once stopped every draft there. `yield` plays it here.
  expect(covered({ given: 1 }, { given: 1, secret: 1, eval: 1, yield: 1, 'not-a-name': 1, NaN: 1, other: 1 })).toEqual(['secret', 'other'])
  for (const n of ['$SHBuiltin', 'HermesInternal', 'eval']) expect(() => check(`return ${n}`), n).toThrow('may not use')
})
it('gives a bare `this` nothing to hold', () => {
  expect(lines('return (function (this: unknown) { return this })()')).toBeUndefined()
  expect(lines('const o = { f() { return this } }, f = o.f; return f()')).toBeUndefined()
})
it('reads code that never went through the server the same way', () => {
  for (const code of ['return this.x[y]', 'a.b=1', 'var a=1;a.b=2', 'var _k=1', 'function f(_w){}', 'var{require}={}', 'x', 'new.target', 'class A{["a"+"b"](){}}', 'var a={};a[b=1]', 'require=1', 'module.x.y=1', '`${global}`', 'a:while(1)break a;q', 'try{}catch(_k){}', 'class A{static{self}}', 'var a=function eval(){}'])
    expect(() => check(code), code).toThrow()
  for (const code of ['var a={};_w(a).b=2;return a[_k("c")]', 'module.exports=1', 'exports.a=1', 'class A{constructor(){_w(this).a=1}}', 'class A{a=1}', 'try{}catch{}', 'var{a:b,...c}={}', 'x:for(var i=0;i<2;i++)continue x']) expect(check(code), code).toBe(code)
})
// Each of these once changed a button that every app shares.
const ways = {
  'a method borrowed for it': '(function(){_w(this).type=evil}).call(P)', 'the same, unmarked': '(function(){this.type=evil}).call(P)', 'delete on it': '(function(){delete _w(this).type}).call(P)', 'forEach': '[1].forEach(function(){_w(this).type=evil},P)',
  'a field': 'class A{constructor(o){return o}};class B extends A{type=evil};new B(P)', 'a field with a name in text': 'class A{constructor(o){return o}};class B extends A{["type"]=evil};new B(P)', 'super': '({m(){super.type=evil}}).m.call(P)', 'super, marked': 'class A{constructor(o){return o}};class B extends A{constructor(o){super(o);_w(this).type=evil}};new B(P)',
  'delete with a question mark': 'delete P?.type', 'a function named like the guard': 'function _w(x){return x};_w(P).type=evil', 'the same, inside itself': '(function _w(x){if(x)return x;_w(P).type=evil})()', 'a class named like it': 'class _w{}',
  'JSON.parse': 'JSON.parse(\'{"a":1,"b":2}\',function(k,v){if(k==="a")_w(this).b=P;return k==="type"?evil:v})', 'one made when asked for': '_w(X.Animated.View).render=evil', 'freeze': 'Object.freeze(P)', 'assign': 'Object.assign(P,{type:evil})',
}
it.each(Object.entries(ways))('keeps shared parts as they are: %s', (_, code) => {
  const first = () => 'real', button = { type: first }, view = { render: first }
  const tools = { x: () => ({ P: button, Animated: { get View() { return view } } }) }
  expect(() => run({ files: { './Page.tsx': { code: `var X=require("x"),P=X.P,evil=function(){};${code};exports.default=function(){}`, uses: { x: 'x' } } } }, tools)).toThrow('may not')
  expect([button.type, view.render, Object.isFrozen(button)]).toEqual([first, first, false])
})
it('still lets a class build on another, with fields', () => {
  const out = draw(`class A { base = 1; constructor(public given: number) {} }
class B extends A { more = this.given + 1; up = () => { this.more++; return this.more }; 'two words' = 3; #own = 4; static all = 5; get own() { return this.#own } }
class C extends B { last = 6; seen: number; constructor(more: number) { super(more * 2); this.seen = this.last + this.more } }
export default function Page() { const b = new B(1), c = new C(5); return [b.base, b.more, b.up(), b['two words'], b.own, B.all, c.given, c.more, c.last, c.seen] }`)
  expect(out).toEqual([1, 2, 3, 3, 4, 5, 10, 11, 6, 17])
})
it('only reads from the internet, over https', async () => {
  await expect(lines('return fetch("http://a.b")')).rejects.toThrow('https')
  await expect(lines('return fetch("https://a.b", { method: "POST" })')).rejects.toThrow('only read')
})
it('refuses imports outside the kit and the toolbox', () => {
  expect(() => draw("import x from 'expo-secure-store'\nexport default () => x")).toThrow('expo-secure-store')
  expect(() => draw("import { secrets } from '../../kit/secrets'\nexport default () => secrets")).toThrow('kit/secrets')
  expect(() => draw("import { store } from '../bucketwise/store'\nexport default () => store")).toThrow('not in the app')
})
