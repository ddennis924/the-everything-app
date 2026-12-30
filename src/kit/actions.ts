import type { Store } from './store'

// What an AI may change in each app. Every setting is plain data, and an action is a named, checked way to change it.
// Nothing here makes a change by itself: steps are tried on a copy, you see what would differ, and only then they count.

/** One blank an action has. */
export type Field = { about: string; needed?: boolean } & (
  | { kind: 'text'; options?: readonly string[]; /** The things it can name. */ of?: (d: any) => { name: string }[] }
  | { kind: 'number'; min?: number; max?: number; whole?: boolean; /** Null means "none". */ orNone?: boolean }
  | { kind: 'yes' }
  | { kind: 'month' }
  | { kind: 'list'; options?: readonly string[] }
)
type Value<F extends Field> = F extends { kind: 'number'; orNone: true } ? number | null : F extends { kind: 'number' } ? number : F extends { kind: 'yes' } ? boolean : F extends { kind: 'list' } ? string[] : string
export type Values<S extends Record<string, Field>> = { [K in keyof S as S[K] extends { needed: true } ? K : never]: Value<S[K]> } & { [K in keyof S as S[K] extends { needed: true } ? never : K]?: Value<S[K]> }

/** Something wrong with a request, in words both you and the AI can act on. */
export class Unclear extends Error {}

export interface Action<D> {
  /** When to use it, for the AI. */
  about: string
  takes: Record<string, Field>
  run: (d: D, given: Record<string, unknown>) => D
}
/** Keeps an action's blanks and its work in step. */
export const action = <D, const S extends Record<string, Field>>(about: string, takes: S, run: (d: D, given: Values<S>) => D): Action<D> => ({ about, takes, run: run as Action<D>['run'] })

/** One thing that would be different. */
export interface Line { what: string; was: string; now: string }

/** What an app tells an assistant about itself. */
export interface AppRules<D = any> {
  /** What the app is, in a sentence or two. */
  about: string
  /** Things you could ask, shown while there is nothing else to show. */
  examples: string[]
  actions: Record<string, Action<D>>
  /** The settings and totals an AI needs to see. */
  setup: (d: D) => unknown
  /** What a change leads to, in one sentence. */
  outcome: (d: D) => string
  /** Every difference between two versions, worked out from the data itself, never from what the AI says it did. */
  lines: (before: D, after: D) => Line[]
  /** Puts the settings back, and keeps anything that arrived since. */
  restore: (before: D) => (d: D) => D
  /** What the setup holds, in words for the person who shares it. */
  shares: string
  /** Looks something up that is too long or too private for the setup. Used only with your permission. */
  find?: { name: string; /** What it finds, such as payments. */ what: string; /** What each of those says. */ detail: string; about: string; takes: Record<string, Field>; run: (d: D, given: Record<string, unknown>) => unknown }
}
export type AppAI<D = any> = AppRules<D> & { /** Where the data is. */ store: Pick<Store<D>, 'get' | 'set'> }
/** What a server's copy needs to know as well. */
export interface Copied<D = any> {
  store: Store<D>
  /** Long lists, sent only when they change. */ apart: string[]
  /** What stays on the phone. */ leaveOut: string[]
  /** Nothing of yours is in it yet, so a copy may take its place. */ fresh: (d: D) => boolean
  /** Made-up data, which is never sent. */ example: (d: D) => boolean
}
export type Apps = Record<string, AppAI>

/** One requested change: which app, what to do, and the details. */
export interface Step { app: string; do: string; with: Record<string, unknown> }

/** Finds something by the name you'd call it. `exact` takes nothing but its full name. */
export function find<T extends { name: string }>(list: T[], name: string, what: string, exact = false): T {
  const wanted = name.trim().toLowerCase(), same = list.filter((x) => x.name.toLowerCase() === wanted)
  const close = same.length || exact ? same : list.filter((x) => x.name.toLowerCase().includes(wanted))
  if (close.length === 1) return close[0]
  throw new Unclear(close.length ? `More than one ${what} fits "${name}": ${close.map((x) => x.name).join(', ')}.` : `There is no ${what} called "${name}". There is: ${list.map((x) => x.name).join(', ') || 'none yet'}.`)
}

/** The same step with full names in place of loose ones, so it can't mean something else later on. */
function settle(takes: Record<string, Field>, given: Record<string, unknown>, d: unknown, exact: boolean) {
  return Object.fromEntries(Object.entries(given).map(([key, v]) => {
    const f = takes[key]
    return [key, f.kind === 'text' && f.of ? find(f.of(d), v as string, key, exact).name : v]
  }))
}

/** Checks details that came from outside against what an action takes. Throws `Unclear` for anything that doesn't fit. */
export function check(takes: Record<string, Field>, given: unknown): Record<string, unknown> {
  if (typeof given !== 'object' || given === null || Array.isArray(given)) throw new Unclear('The details have to be an object.')
  const out: Record<string, unknown> = {}
  for (const [key, v] of Object.entries(given)) {
    const f = Object.hasOwn(takes, key) ? takes[key] : undefined
    if (!f) throw new Unclear(`There is no "${key}" here. It takes: ${Object.keys(takes).join(', ')}.`)
    if (v === undefined || (v === null && !(f.kind === 'number' && f.orNone))) continue
    const wrong = (need: string) => new Unclear(`"${key}" has to be ${need}.`)
    if (f.kind === 'number' && v !== null) {
      if (typeof v !== 'number' || !Number.isFinite(v)) throw wrong('a number')
      if (f.whole && !Number.isInteger(v)) throw wrong('a whole number')
      if (v < (f.min ?? 0) || v > (f.max ?? 1e9)) throw wrong(`from ${f.min ?? 0} to ${f.max ?? 1e9}`)
    }
    if (f.kind === 'yes' && typeof v !== 'boolean') throw wrong('true or false')
    if (f.kind === 'month' && (typeof v !== 'string' || !/^2\d{3}-(0[1-9]|1[0-2])$/.test(v))) throw wrong('a month like 2027-06')
    if (f.kind === 'text') {
      if (typeof v !== 'string' || !v.trim() || v.length > 200) throw wrong('a short text')
      if (f.options && !f.options.includes(v)) throw wrong(`one of: ${f.options.join(', ')}`)
    }
    if (f.kind === 'list') {
      if (!Array.isArray(v) || v.length > 100 || v.some((x) => typeof x !== 'string')) throw wrong('a list of texts')
      const odd = f.options && v.find((x) => !f.options!.includes(x))
      if (odd !== undefined) throw wrong(`made of: ${f.options!.join(', ')}. "${odd}" is not one of them`)
    }
    out[key] = typeof v === 'string' ? v.trim() : v
  }
  const missing = Object.keys(takes).filter((k) => takes[k].needed && !(k in out))
  if (missing.length) throw new Unclear(`Missing: ${missing.join(', ')}.`)
  return out
}

/** The same blanks as a JSON schema. */
export function schema(takes: Record<string, Field>) {
  const one = (f: Field) => {
    const description = f.about
    if (f.kind === 'yes') return { type: 'boolean', description }
    if (f.kind === 'number') return { type: f.orNone ? ['number', 'null'] : 'number', description }
    if (f.kind === 'month') return { type: 'string', description: `${description} As YYYY-MM.` }
    const text = { type: 'string', ...(f.options && { enum: f.options }) }
    return f.kind === 'list' ? { type: 'array', items: text, description } : { ...text, description }
  }
  return {
    type: 'object' as const,
    properties: Object.fromEntries(Object.entries(takes).map(([k, f]) => [k, one(f)])),
    required: Object.keys(takes).filter((k) => takes[k].needed),
    additionalProperties: false,
  }
}

/** What every app's data would be after these steps. Nothing is saved. Throws `Unclear` when a step can't be done. */
export const tryOut = (apps: Apps, steps: Step[], exact = false): Map<string, unknown> => work(apps, steps, exact).after

function work(apps: Apps, steps: Step[], exact: boolean): { after: Map<string, unknown>; settled: Step[] } {
  const settled: Step[] = []
  const after = new Map<string, unknown>()
  for (const step of steps) {
    const app = Object.hasOwn(apps, step.app) ? apps[step.app] : undefined
    if (!app) throw new Unclear(`There is no app called "${step.app}".`)
    const what = Object.hasOwn(app.actions, step.do) ? app.actions[step.do] : undefined
    if (!what) throw new Unclear(`${step.app} has no change called "${step.do}".`)
    const now = after.get(step.app) ?? app.store.get(), given = settle(what.takes, check(what.takes, step.with), now, exact)
    settled.push({ ...step, with: given })
    after.set(step.app, what.run(now, given))
  }
  return { after, settled }
}

/** Everything these steps would make different from how it is right now. */
export const linesOf = (apps: Apps, steps: Step[], exact = false): Line[] => [...tryOut(apps, steps, exact)].flatMap(([name, after]) => apps[name].lines(apps[name].store.get(), after))

/** Makes the changes. Returns how things were, for Undo. */
export function make(apps: Apps, steps: Step[]): Map<string, unknown> {
  const after = tryOut(apps, steps), before = new Map([...after.keys()].map((name) => [name, apps[name].store.get()]))
  for (const [name, d] of after) apps[name].store.set(() => d)
  return before
}
export function undo(apps: Apps, before: Map<string, unknown>) {
  for (const [name, d] of before) apps[name].store.set(apps[name].restore(d))
}

/** What Claude calls an action. It allows no spaces there, and an app's name may have them. */
export const toolName = (app: string, action: string) => `${app.replace(/\W/g, '_')}-${action}`

/** Every change as a tool for an AI, in an order that never changes. */
export const toolsFor = (apps: Apps, details: boolean) =>
  Object.entries(apps).flatMap(([app, { actions, find }]) => [
    ...Object.entries(actions).map(([name, a]) => ({ name: toolName(app, name), about: a.about, schema: schema(a.takes), changes: true })),
    ...(find && details ? [{ name: toolName(app, find.name), about: find.about, schema: schema(find.takes), changes: false }] : []),
  ])

/** Does what an AI asked for on a copy. A change that works is added to `steps`. */
export function useTool(apps: Apps, steps: Step[], tool: string, given: unknown, details: boolean): { content: string; wrong: boolean } {
  const at = tool.indexOf('-'), app = Object.keys(apps).find((a) => a.replace(/\W/g, '_') === tool.slice(0, at)) ?? tool.slice(0, at), name = tool.slice(at + 1), known = Object.hasOwn(apps, app) ? apps[app] : undefined
  try {
    if (known?.find && name === known.find.name) {
      if (!details) throw new Unclear(`The person has not allowed looking at ${known.find.what}. They can allow it in Ask.`)
      return { content: JSON.stringify(known.find.run(tryOut(apps, steps).get(app) ?? known.store.get(), check(known.find.takes, given))), wrong: false }
    }
    if (at < 0 || !known) throw new Unclear(`There is no tool called "${tool}".`)
    const { after, settled } = work(apps, [...steps, { app, do: name, with: given as Step['with'] }], false)
    steps.push(settled.at(-1)!)
    return { content: JSON.stringify({ differences: linesOf(apps, steps).map((l) => `${l.what}: ${l.was ? `${l.was} -> ` : ''}${l.now}`), leads_to: known!.outcome(after.get(app)) }), wrong: false }
  } catch (e) {
    if (!(e instanceof Unclear)) throw e
    return { content: e.message, wrong: true }
  }
}

/** Finds the changes in something Claude wrote, or in a link. Null when there are none. */
export function readSteps(text: string): Step[] | null {
  const tries = [...text.matchAll(/```(?:json)?\s*([\s\S]*?)```/g)].map((m) => m[1]).concat(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))
  for (const t of tries) {
    let found: unknown
    try {
      found = JSON.parse(t)
    } catch {
      continue
    }
    const list = (found as { changes?: unknown } | null)?.changes
    if (!Array.isArray(list) || !list.length || list.length > 200) continue
    if (list.every((s) => typeof s?.app === 'string' && typeof s.do === 'string' && typeof s.with === 'object')) return list.map((s) => ({ app: s.app, do: s.do, with: s.with ?? {} }))
  }
  return null
}

/** Everything the Claude app needs to answer with changes this phone can read. */
export function forClaude(apps: Apps, question: string): string {
  const list = Object.entries(apps).map(([name, app]) => {
    const actions = Object.entries(app.actions).map(([k, a]) => ({ do: k, about: a.about, with: schema(a.takes) }))
    return `App "${name}": ${app.about}\n\nHow it is set up now:\n${JSON.stringify(app.setup(app.store.get()))}\n\nChanges it can make:\n${JSON.stringify(actions)}`
  })
  return `${question.trim() || 'Look at my setup and suggest what to change.'}

This is about my personal iPhone app, Everything. If something should change, answer in a sentence or two and then give one JSON code block like this, using only the changes listed below:
{"changes":[{"app":"${Object.keys(apps)[0]}","do":"name of the change","with":{}}]}
I will copy your answer back into the app. It shows me each change, and nothing happens until I accept. If my question needs no change, just answer it.

${list.join('\n\n')}`
}
