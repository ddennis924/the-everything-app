import { check, DOORS, NAMES, Refused } from './check'

// Runs a draft's code with the few things it may use. See `check.ts` for what it may say.

/** What the server sends: each file's code, and what the names it imports stand for. */
export interface Packed { files: Record<string, { code: string; uses: Record<string, string> }> }

const readOnly = new WeakSet<object>()
const real = globalThis as unknown as Record<string, any>
const isObject = (v: unknown): v is object => (typeof v === 'object' && v !== null) || typeof v === 'function'

/** Marks the tools, and what hangs on them, as not a draft's to change. */
function protect(v: unknown, deep = 4) {
  if (!isObject(v) || readOnly.has(v)) return
  readOnly.add(v)
  if (!deep) return
  for (const k of Object.getOwnPropertyNames(v)) {
    const d = Object.getOwnPropertyDescriptor(v, k)
    if (d && 'value' in d) protect(d.value, deep - 1)
    // Some tools are only made when something asks for them.
    else if (d?.get && typeof v === 'object') try { protect((v as Record<string, unknown>)[k], deep - 1) } catch { /* Not on this phone. */ }
  }
}
const mayWrite = <T>(o: T): T => {
  if (isObject(o) && readOnly.has(o)) throw new Error('An app may not change the tools it shares with other apps.')
  return o
}
const mayRead = (k: unknown) => {
  if (typeof k === 'number' || typeof k === 'symbol') return k
  const name = `${k as string}`
  if (name[0] === '_' || DOORS.has(name)) throw new Error(`An app may not use ${name}`)
  return name
}

for (const f of [mayRead, mayWrite]) protect(f)

/** A look at an object that shows only some of it, and changes none of it. */
const view = <T extends object>(from: T, hide: readonly string[] = []): T =>
  Object.freeze(Object.fromEntries(Object.getOwnPropertyNames(from).filter((k) => !hide.includes(k) && !DOORS.has(k) && k !== 'length' && k !== 'name').map((k) => [k, (from as Record<string, unknown>)[k]]))) as T

/** The same class or function, with nothing on it that can be changed. */
const sealed = <T extends object>(from: T): T => {
  const no = () => { throw new Error('An app may not change what it shares with other apps.') }
  return new Proxy(from, { set: no, defineProperty: no, deleteProperty: no, setPrototypeOf: no })
}

const objects = {
  ...view(Object as unknown as Record<string, any>),
  assign: (to: object, ...from: object[]) => {
    if (typeof to === 'function') throw new Error('An app may not add to a function.')
    return Object.assign(mayWrite(to), ...from)
  },
  // The compiler marks every file this way. Nothing else needs it.
  defineProperty: (to: object, key: string, d: PropertyDescriptor) => {
    if (key !== '__esModule' || typeof to !== 'object') throw new Error('An app may not use defineProperty.')
    return Object.defineProperty(mayWrite(to), key, { value: d.value })
  },
  defineProperties: undefined,
  freeze: (o: unknown) => Object.freeze(mayWrite(o)),
  seal: (o: unknown) => Object.seal(mayWrite(o)),
  preventExtensions: (o: unknown) => Object.preventExtensions(mayWrite(o)),
}

/** With a function to change what it reads, `JSON.parse` would also change what that function puts in. */
const json = Object.freeze({
  ...view(JSON),
  parse: (text: string, change?: unknown) => {
    if (change !== undefined) throw new Error('An app may not change what JSON.parse reads while it reads.')
    return JSON.parse(text) as unknown
  },
})

/** Reads from the internet, and only that. No sign-ins go along. */
const get = async (address: unknown, how: { method?: string; headers?: Record<string, string>; signal?: AbortSignal } = {}) => {
  const url = String(address)
  if (!/^https:\/\//i.test(url)) throw new Error('An app may only read from https addresses.')
  if (!/^(GET|HEAD)$/i.test(how.method ?? 'GET')) throw new Error('A draft may only read from the internet.')
  return fetch(url, { method: how.method, headers: how.headers, signal: how.signal, credentials: 'omit' })
}

function names(): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const n of NAMES) out[n] = typeof real[n] === 'function' ? (/^[A-Z]/.test(n) ? sealed(real[n]) : real[n]) : real[n]
  const ObjectCopy = function (v: unknown) { return Object(v) }
  return { ...out, Object: Object.freeze(Object.assign(ObjectCopy, objects)), JSON: json, Math: view(Math), console: view({ log() {}, warn() {}, error() {}, info() {} }), fetch: get, Intl: real.Intl && view(real.Intl) }
}

const helpers: Record<string, unknown> = {
  interopRequireDefault: (m: any) => (m && m.__esModule ? m : { default: m }),
  interopRequireWildcard: (m: any) => (m && m.__esModule ? m : { ...m, default: m }),
}

/** Whether code may use this name for something of its own. The iPhone's engine keeps `$SHBuiltin` for itself, for one. */
const free = new Map<string, boolean>()
const mayCover = (n: string) => {
  let yes = free.get(n)
  if (yes === undefined) {
    try { new Function(n, '"use strict"'); yes = true } catch { yes = false }
    free.set(n, yes)
  }
  return yes
}

/** What was read before doesn't have to be read again: most files stay the same from one version to the next. */
let had = new Map<string, string>()
const readAll = (codes: string[]) => { had = new Map(codes.map((c) => [c, had.get(c) ?? check(c)])); return (c: string) => had.get(c)! }

/** Everything the page may import, by the name the server gives it. */
export type Tools = Record<string, () => unknown>

/** Gives what one file of a draft hands out. Null when there is no such file. */
export type Opened = (file: string) => Record<string, unknown> | null

/** Checks a draft. Each file runs once, when something asks for it. Throws with the reason in words. */
export function open(packed: Packed, tools: Tools): Opened {
  const read = readAll(Object.values(packed.files).map((f) => f.code)), files = new Map(Object.entries(packed.files).map(([name, f]) => [name, { code: read(f.code), uses: new Map(Object.entries(f.uses)) }]))
  const given = names()
  // Whatever else the phone has under a plain name is covered up, so that a name the check missed leads nowhere.
  const cover = Object.getOwnPropertyNames(real).filter((n) => /^[A-Za-z_$][\w$]*$/.test(n) && !(n in given) && !['undefined', 'NaN', 'Infinity'].includes(n) && mayCover(n))
  const passed = Object.keys(given).filter((n) => !['undefined', 'NaN', 'Infinity'].includes(n))
  const made = new Map<string, { exports: Record<string, unknown> }>()
  const load = (name: string): unknown => {
    const file = files.get(name)
    if (!file) {
      const help = /^@babel\/runtime\/helpers\/(\w+)$/.exec(name)?.[1]
      const tool = help && Object.hasOwn(helpers, help) ? { default: helpers[help], __esModule: true } : Object.hasOwn(tools, name) ? tools[name]() : undefined
      if (!tool) throw new Refused(`An app may not use ${name}`)
      protect(tool)
      return tool
    }
    const before = made.get(name)
    if (before) return before.exports
    const mod: { exports: Record<string, unknown> } = { exports: {} }
    made.set(name, mod)
    const need = (n: string) => {
      const to = file.uses.get(n)
      if (to === undefined) throw new Refused(`An app may not use ${n}`)
      return load(to)
    }
    // Strict, so that a bare `this` is nothing instead of everything.
    new Function(...cover, ...passed, 'require', 'module', 'exports', '_k', '_w', `"use strict";(function(){${file.code}\n}).call(undefined)`)
      .call(undefined, ...cover.map(() => undefined), ...passed.map((n) => given[n]), need, mod, mod.exports, mayRead, mayWrite)
    return mod.exports
  }
  return (file) => (files.has(file) ? (load(file) as Record<string, unknown>) : null)
}
/** Its page, or another one of its screens. */
export function pageOf(opened: Opened, first = './Page.tsx'): () => unknown {
  const page = opened(first)?.default
  if (typeof page !== 'function') throw new Refused('The app has no page')
  return page as () => unknown
}
export const run = (packed: Packed, tools: Tools, first?: string) => pageOf(open(packed, tools), first)
