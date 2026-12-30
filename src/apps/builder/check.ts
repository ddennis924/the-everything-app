import { parse } from 'acorn'

// Reads the code of a draft before it may run. A draft shares the phone's memory with every other app here, so it gets
// a short list of names and nothing else. The builder's server prepares the code, but nothing here trusts that it did.
//
// What this can't stop: a draft that sends out what you type into that same draft, one that looks like something it
// isn't, one that is slow, and a mistake in these lines.

export class Refused extends Error {}

/** JavaScript's own names a draft may use. `run.ts` hands it copies it can't change. */
export const NAMES = [
  'AbortController', 'Array', 'ArrayBuffer', 'BigInt', 'Boolean', 'DataView', 'Date', 'Error', 'Float32Array', 'Float64Array', 'Infinity', 'Int16Array', 'Int32Array', 'Int8Array', 'Intl', 'JSON', 'Map', 'Math', 'NaN', 'Number',
  'Object', 'Promise', 'RangeError', 'RegExp', 'Set', 'String', 'Symbol', 'SyntaxError', 'TextDecoder', 'TextEncoder', 'TypeError', 'URL', 'URLSearchParams', 'Uint16Array', 'Uint32Array', 'Uint8Array', 'Uint8ClampedArray', 'WeakMap', 'WeakSet',
  'cancelAnimationFrame', 'clearInterval', 'clearTimeout', 'console', 'decodeURIComponent', 'encodeURIComponent', 'fetch', 'isFinite', 'isNaN', 'parseFloat', 'parseInt', 'queueMicrotask', 'requestAnimationFrame', 'setInterval', 'setTimeout', 'undefined',
]
const OURS = ['require', 'module', 'exports', '_k', '_w']
/** What code on the animation thread may use. */
const MOVING = ['Array', 'Boolean', 'Date', 'Infinity', 'JSON', 'Map', 'Math', 'NaN', 'Number', 'Object', 'Set', 'String', 'isFinite', 'isNaN', 'parseFloat', 'parseInt', 'undefined', 'console', 'requestAnimationFrame', 'cancelAnimationFrame', '_k']

/** Doors out of a draft that hang on ordinary objects. */
export const DOORS = new Set(['constructor', '__proto__', 'prototype', 'callee', 'caller', 'getPrototypeOf', 'setPrototypeOf', 'getOwnPropertyDescriptor', 'getOwnPropertyDescriptors', 'getOwnPropertyNames', 'getOwnPropertySymbols', '__defineGetter__', '__defineSetter__', '__lookupGetter__', '__lookupSetter__',
  // The way from one view on the screen to the ones around it, and so to other apps.
  'parentNode', 'parentElement', 'offsetParent', 'ownerDocument', 'getRootNode', 'nextSibling', 'previousSibling', 'nextElementSibling', 'previousElementSibling'])
/** Names with an underscore that the tools write themselves. */
const MARKS = new Set(['__esModule', '__closure', '__workletHash', '__initData', '__pluginVersion', '__stackDetails'])
const NEVER = new Set(['eval', 'Function', 'globalThis', 'global', 'window', 'self', 'Reflect', 'Proxy', '$SHBuiltin'])

/** The guard for `a[b]`, in words that also work on the animation thread. */
const KEY_GUARD = `let _k=k=>{if(typeof k==="number"||typeof k==="symbol")return k;k=""+k;if(k[0]==="_"||${JSON.stringify([...DOORS])}.includes(k))throw new Error("An app may not use "+k);return k};`

type Node = { type: string; start: number; end: number; [key: string]: any }
const isNode = (v: unknown): v is Node => typeof (v as Node | null)?.type === 'string'
const kids = (n: Node): Node[] => Object.entries(n).flatMap(([k, v]) => (k === 'type' ? [] : Array.isArray(v) ? v.filter(isNode) : isNode(v) ? [v] : []))

/** The names a pattern such as `{ a, b: [c] }` makes. */
function made(p: Node | null): string[] {
  if (!p) return []
  switch (p.type) {
    case 'Identifier': return [p.name]
    case 'ObjectPattern': return p.properties.flatMap((x: Node) => made(x.type === 'RestElement' ? x.argument : x.value))
    case 'ArrayPattern': return p.elements.flatMap(made)
    case 'AssignmentPattern': return made(p.left)
    case 'RestElement': return made(p.argument)
    default: return []
  }
}
const isFunction = (n: Node) => /Function/.test(n.type)

/** `var` and functions belong to the whole function around them, not to their block. */
function hoisted(n: Node, top = true): string[] {
  if (!top && (isFunction(n) || n.type === 'ClassBody')) return n.type === 'FunctionDeclaration' && n.id ? [n.id.name] : []
  return [...(n.type === 'VariableDeclaration' && n.kind === 'var' ? n.declarations.flatMap((d: Node) => made(d.id)) : []), ...kids(n).flatMap((k) => hoisted(k, false))]
}
const ownNames = (list: Node[]) => list.flatMap((n) => (n.type === 'VariableDeclaration' ? n.declarations.flatMap((d: Node) => made(d.id)) : /^(Class|Function)Declaration$/.test(n.type) && n.id ? [n.id.name] : []))

/**
 * Returns the code to run, or throws `Refused`. `moving` is code for the animation thread, which has other names
 * and starts as `(function(){let[a,b]=this.__closure;…})`.
 */
export function check(code: string, moving = false): string {
  let tree: Node
  try {
    tree = parse(code, { ecmaVersion: 'latest', sourceType: 'script', allowReturnOutsideFunction: true }) as unknown as Node
  } catch (e) {
    throw new Refused(`It can't be read: ${(e as Error).message}`)
  }
  const free = new Set(moving ? MOVING : [...NAMES, ...OURS]), edits: [at: number, to: number, text: string][] = []
  const no = (what: string): never => { throw new Refused(`An app may not use ${what}`) }
  const guards = ['_k', '_w', 'require'], name = (n: string) => { if (NEVER.has(n)) no(n); if (guards.includes(n)) no(`a new meaning for ${n}`) }
  const key = (n: string) => { if (DOORS.has(n) || (n[0] === '_' && !MARKS.has(n))) no(n) }
  const guarded = (n: Node, by: string) => n.type === 'CallExpression' && n.callee.type === 'Identifier' && n.callee.name === by && n.arguments.length === 1

  /** A key in `a.b`, `a['b']`, `{ b: 1 }` or a class. */
  const keyOf = (k: Node, computed: boolean) => {
    if (k.type === 'PrivateIdentifier') return
    if (!computed && k.type === 'Identifier') key(k.name)
    else if (k.type === 'Literal') key(String(k.value))
    else if (!guarded(k, '_k')) no('a name it works out while it runs')
  }
  /** What a draft writes to. Its own things only: `_w` stops it from changing the tools every app shares. */
  const written = (n: Node, names: string[][]): void => {
    if (n.type === 'ChainExpression') return written(n.expression, names)
    for (const t of n.type === 'ObjectPattern' ? n.properties.map((p: Node) => (p.type === 'RestElement' ? p.argument : p.value)) : n.type === 'ArrayPattern' ? n.elements.filter(Boolean) : n.type === 'AssignmentPattern' ? [n.left] : n.type === 'RestElement' ? [n.argument] : []) written(t, names)
    if (n.type === 'Identifier' && (guards.includes(n.name) || (!names.some((s) => s.includes(n.name)) && free.has(n.name)))) no(`a new meaning for ${n.name}`)
    if (n.type !== 'MemberExpression' || moving) return
    const o: Node = n.object
    // `this` is no exception: `(function () { this.a = 1 }).call(tool)`.
    if (guarded(o, '_w') || (o.type === 'Identifier' && /^(module|exports)$/.test(o.name) && !names.some((s) => s.includes(o.name)))) return
    no('a change to something it was not seen making')
  }

  const walk = (n: Node, names: string[][]): void => {
    const all = (list: (Node | null)[], inside = names) => { for (const k of list) if (k) walk(k, inside) }
    /** Checks the parts of a pattern that aren't names it makes. */
    const pattern = (p: Node | null, inside: string[][]): void => {
      if (!p) return
      if (p.type === 'Identifier') { if ([...guards, ...NEVER].includes(p.name)) no(`a new meaning for ${p.name}`) }
      else if (p.type === 'ObjectPattern') for (const x of p.properties) { if (x.type !== 'RestElement') { keyOf(x.key, x.computed); if (x.computed) walk(x.key, inside) } pattern(x.type === 'RestElement' ? x.argument : x.value, inside) }
      else if (p.type === 'ArrayPattern') for (const x of p.elements) pattern(x, inside)
      else if (p.type === 'AssignmentPattern') { pattern(p.left, inside); walk(p.right, inside) }
      else if (p.type === 'RestElement') pattern(p.argument, inside)
      else walk(p, inside)
    }
    if (isFunction(n)) {
      if (n.id) name(n.id.name)
      const mine = [...n.params.flatMap(made), ...hoisted(n.body), ...(n.id ? [n.id.name] : []), ...(n.type === 'ArrowFunctionExpression' ? [] : ['arguments'])], inside = [...names, mine]
      for (const p of n.params) pattern(p, inside)
      return walk(n.body, inside)
    }
    switch (n.type) {
      case 'Program': return all(n.body, [...names, [...hoisted(n), ...ownNames(n.body)]])
      case 'BlockStatement': case 'StaticBlock': return all(n.body, [...names, ownNames(n.body)])
      case 'SwitchStatement': walk(n.discriminant, names); return all(n.cases, [...names, ownNames(n.cases.flatMap((c: Node) => c.consequent))])
      case 'ForStatement': return all([n.init, n.test, n.update, n.body], [...names, n.init ? ownNames([n.init]) : []])
      case 'ForInStatement': case 'ForOfStatement': {
        const inside = [...names, ownNames([n.left])]
        if (n.left.type !== 'VariableDeclaration') written(n.left, names)
        return all([n.left, n.right, n.body], inside)
      }
      case 'CatchClause': pattern(n.param, names); return walk(n.body, [...names, made(n.param)])
      case 'VariableDeclarator': pattern(n.id, names); return all([n.init])
      case 'ClassDeclaration': case 'ClassExpression': {
        if (n.id) name(n.id.name)
        // The class it builds on may hand back something shared, and a field would then be written on that. The server writes these as `_w(this).a = 1`.
        if (n.superClass && n.body.body.some((m: Node) => m.type === 'PropertyDefinition' && !m.static && m.key.type !== 'PrivateIdentifier')) no('a field in a class that builds on another')
        return all([n.superClass, n.body], n.id ? [...names, [n.id.name]] : names)
      }
      case 'MethodDefinition': if (n.kind !== 'constructor') keyOf(n.key, n.computed); return all([n.computed ? n.key : null, n.value])
      case 'PropertyDefinition': case 'Property': keyOf(n.key, n.computed); return all([n.computed ? n.key : null, n.value])
      case 'MemberExpression': keyOf(n.property, n.computed); return all([n.object, n.computed ? n.property : null])
      case 'AssignmentExpression': {
        written(n.left, names)
        if (n.left.type === 'MemberExpression' && n.left.property.name === '__initData' && n.right.type !== 'Identifier') no('hidden code')
        return all([n.left, n.right])
      }
      case 'ObjectPattern': return all(n.properties)
      case 'UpdateExpression': written(n.argument, names); return walk(n.argument, names)
      case 'UnaryExpression': if (n.operator === 'delete') written(n.argument, names); return walk(n.argument, names)
      case 'ThisExpression': return moving && !movingThis.has(n.start) ? no('this') : undefined
      case 'Identifier': {
        if (NEVER.has(n.name)) no(n.name)
        if (!names.some((s) => s.includes(n.name)) && !free.has(n.name)) no(n.name)
        return
      }
      case 'LabeledStatement': return walk(n.body, names)
      case 'BreakStatement': case 'ContinueStatement': return
      case 'ImportExpression': case 'MetaProperty': case 'WithStatement': return no('that')
      case 'PrivateIdentifier': case 'Literal': case 'TemplateElement': case 'Super': return
      default: return all(kids(n))
    }
  }

  // The animation thread's code begins by unpacking what it was given. That is the only `this` it may use.
  const movingThis = new Set<number>()
  if (moving) {
    const f: Node | undefined = tree.body.length === 1 && tree.body[0].type === 'ExpressionStatement' ? tree.body[0].expression : undefined
    if (!f || !isFunction(f) || f.body.type !== 'BlockStatement') no('that kind of movement')
    for (const st of f!.body.body as Node[]) if (st.type === 'VariableDeclaration') for (const d of st.declarations as Node[]) if (d.init?.type === 'MemberExpression' && d.init.object.type === 'ThisExpression' && d.init.property.name === '__closure') movingThis.add(d.init.object.start)
    edits.push([f!.body.start + 1, f!.body.start + 1, KEY_GUARD])
  } else {
    // Code for the animation thread travels as text, so that text is read the same way.
    const seen = (n: Node): void => {
      if (n.type === 'VariableDeclarator' && n.init?.type === 'ObjectExpression') {
        const text = n.init.properties.find((p: Node) => p.type === 'Property' && !p.computed && (p.key.name ?? p.key.value) === 'code')?.value
        if (/^_worklet_\w+_init_data$/.test(n.id.name ?? '')) {
          if (typeof text?.value !== 'string') no('hidden code')
          edits.push([text.start, text.end, JSON.stringify(check(text.value, true))])
          inits.add(n.id.name)
        }
      }
      if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression' && n.left.property.name === '__initData' && !inits.has(n.right.name)) no('hidden code')
      for (const k of kids(n)) seen(k)
    }
    const inits = new Set<string>()
    seen(tree)
    // Nothing may put something else in the place of those texts. They are passed on in one way only: to a function that is
    // called right where it is written, `(function f([_worklet_1_init_data, …]) {…})([_worklet_1_init_data, …])`, and never again.
    const isInit = (n: Node | null) => n?.type === 'Identifier' && /^_worklet_\w+_init_data$/.test(n.name), said = new Map<string, number>(), once: string[] = []
    const handed = new Set<number>()
    const again = (n: Node): void => {
      if (n.type === 'Identifier') said.set(n.name, (said.get(n.name) ?? 0) + 1)
      if (n.type === 'CallExpression' && n.callee.type === 'FunctionExpression' && n.callee.params[0]?.type === 'ArrayPattern') {
        const gets: (Node | null)[] = n.callee.params[0].elements, given: (Node | null)[] = n.arguments[0]?.elements ?? []
        gets.forEach((g, i) => {
          if (!isInit(g) || given[i]?.type !== 'Identifier' || given[i]?.name !== g?.name || given.slice(0, i).some((x) => x?.type === 'SpreadElement')) return
          handed.add(g!.start)
          if (n.callee.id) once.push(n.callee.id.name)
        })
      }
      const names: Node[] = isFunction(n) ? n.params : n.type === 'CatchClause' && n.param ? [n.param] : n.type === 'VariableDeclarator' && !isInit(n.id) ? [n.id] : []
      const inside = (q: Node): void => { if (isInit(q) && !handed.has(q.start)) no('hidden code'); for (const k of kids(q)) inside(k) }
      for (const q of names) if (made(q).some((x) => /^_worklet_\w+_init_data$/.test(x))) inside(q)
      if (n.type === 'VariableDeclarator' && isInit(n.id) && !inits.has(n.id.name)) no('hidden code')
      if (n.type === 'VariableDeclarator' && isInit(n.id) && n.init?.type !== 'ObjectExpression') no('hidden code')
      if (/^(Class|Function)/.test(n.type) && isInit(n.id)) no('hidden code')
      const target = n.type === 'AssignmentExpression' ? n.left : n.type === 'UpdateExpression' ? n.argument : /^For(In|Of)/.test(n.type) ? n.left : null
      if (target && made(target).some((x) => inits.has(x))) no('hidden code')
      if (n.type === 'MemberExpression' && n.object.type === 'Identifier' && inits.has(n.object.name)) no('hidden code')
      if (n.type === 'Property' && !n.computed && (n.key.name ?? n.key.value) === '__initData') no('hidden code')
      for (const k of kids(n)) again(k)
    }
    again(tree)
    if (once.some((f) => said.get(f) !== 1)) no('hidden code')
  }
  walk(tree, [])
  let out = code
  for (const [from, to, text] of edits.sort((a, b) => b[0] - a[0])) out = out.slice(0, from) + text + out.slice(to)
  return out
}
