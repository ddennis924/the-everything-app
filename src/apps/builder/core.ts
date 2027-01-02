import type { SFSymbol } from 'sf-symbols-typescript'
import type { Trial } from '../../kit/app'
import type { Packed } from './run'

// What the phone and the builder's server say to each other, and what the phone makes of it. No screens in here.

export interface Card { folder: string; name: string; symbol: SFSymbol; color: string; /** Not finished, or a finished one with changes you're trying. */ draft: boolean }
export interface Entry { id: number; who: 'you' | 'claude' | 'note'; text: string; at: number; /** Answers to tap, when this is a question. */ options?: string[]; /** Said while Claude was at work, and not read yet. */ waiting?: true; /** What Claude did before it said this. */ steps?: string[]; /** The version this led to. */ made?: string; /** Ideas for what is next, to tap. */ next?: string[]; /** How many photos came with it. */ photos?: number; /** You wanted to hear the plan first. */ plan?: true; /** The pages Claude drew before it said this. */ shows?: string[]; /** The page you were looking at when you said this. Empty for all of them. */ page?: string; /** The same page by its title. */ about?: string; /** It went wrong, and may work the next time. */ again?: true; /** The phone's own name for it, so that it is never said twice. */ mid?: string }
export interface Version { id: string; what: string; at: number; /** When it went to Everything. */ kept?: number; /** The version it was made from. */ from?: string; /** The empty page a new app starts with. */ empty?: true }
export interface Draft extends Packed { /** The same code always has the same one. */ id: string }
export interface Open { folder: string; name: string; chat: Entry[]; versions: Version[]; /** The version you see. */ at: string | null; /** What is going on, in words. Empty when nothing is. */ busy: string; draft: Draft | null; /** An earlier version, only to look at. */ look?: { id: string; draft: Draft } | null; /** What Claude did since it last said something. */ steps?: string[]; /** What it is saying right now. */ part?: string; /** When it began. */ since?: number; /** How much of the conversation Claude can hold is used, up to 1. */ full?: number; /** What Claude drew beside the app. An older server has none. */ pages?: Drawn[] }
/** A page Claude drew to show you something. It isn't part of the app. */
export interface Drawn extends Packed { id: string; /** Another one each time it is drawn again. */ rev: string; title: string; note: string; /** Pages that came of the same thing you said. */ set: number; /** What you said. */ what: string; at: number }
/** The pages by set, in the order they come in. */
export function sets(pages: readonly Drawn[]): { set: number; what: string; at: number; pages: Drawn[] }[] {
  const out = new Map<number, { set: number; what: string; at: number; pages: Drawn[] }>()
  for (const p of pages) { const had = out.get(p.set); if (had) had.pages.push(p); else out.set(p.set, { set: p.set, what: p.what, at: p.at, pages: [p] }) }
  return [...out.values()]
}
export interface KeptFile { path: string; /** Null takes the file away. */ text: string | null }
export interface Finished { folder: string; /** The commit these files belong on. */ base: string; files: KeptFile[]; /** The version they are from. An older server doesn't say. */ at?: string }

export type Heard =
  | { type: 'apps'; apps: Card[]; can?: string[] }
  | ({ type: 'app'; /** How long it has been at work. */ going?: number } & Open)
  | { type: 'steps'; folder: string; steps: string[] }
  | { type: 'part'; folder: string; text: string }
  | { type: 'full'; folder: string; full: number }
  | { type: 'made'; folder: string; id: number; made: string }
  | { type: 'pages'; folder: string; pages: Drawn[] }
  | { type: 'showed'; folder: string; id: number; shows: string[] }
  | { type: 'photo'; folder: string; id: number; n: number; data: string }
  | { type: 'chat'; folder: string; entry: Entry }
  | { type: 'heard'; folder: string; id: number }
  | { type: 'look'; folder: string; id: string; draft: Draft }
  | { type: 'busy'; folder: string; busy: string; going?: number }
  | { type: 'draft'; folder: string; draft: Draft }
  | { type: 'versions'; folder: string; versions: Version[]; at: string | null }
  | ({ type: 'finished' } & Finished)
  | { type: 'sorry'; folder?: string; about: string; message: string; mid?: string }

export interface Live { apps: Card[] | null; app: Open | null; /** Something that went wrong, in words. */ sorry: string; /** What this server understands beyond the first version. The phone shows only what works. */ can: string[] }
export const nothing: Live = { apps: null, app: null, sorry: '', can: [] }

export function hear(l: Live, m: Heard, now = Date.now()): Live {
  if (m.type === 'apps') return { ...l, apps: m.apps, can: m.can ?? [] }
  if (m.type === 'app') { const { type: _, going = 0, ...app } = m; return { ...l, app: { ...app, since: now - going }, sorry: '' } }
  if (m.type === 'sorry') return { ...l, sorry: m.message }
  if (!l.app || l.app.folder !== m.folder) return l
  const app = l.app
  switch (m.type) {
    case 'chat': return { ...l, sorry: '', app: { ...app, ...(m.entry.who === 'claude' && { steps: [], part: '' }), chat: app.chat.some((e) => e.id === m.entry.id) ? app.chat : [...app.chat, m.entry] } }
    case 'heard': return { ...l, app: { ...app, chat: app.chat.map((e) => (e.id === m.id ? { ...e, waiting: undefined } : e)) } }
    case 'look': return { ...l, sorry: '', app: { ...app, look: { id: m.id, draft: m.draft } } }
    case 'busy': return { ...l, app: { ...app, busy: m.busy, ...(m.going !== undefined ? { since: now - m.going } : !app.busy && { since: now }), ...(!m.busy && { steps: [], part: '' }) } }
    case 'steps': return { ...l, app: { ...app, steps: m.steps } }
    case 'part': return { ...l, app: { ...app, part: m.text } }
    case 'full': return { ...l, app: { ...app, full: m.full } }
    case 'made': return { ...l, app: { ...app, chat: app.chat.map((e) => (e.id === m.id ? { ...e, made: m.made } : e)) } }
    case 'pages': return { ...l, app: { ...app, pages: m.pages } }
    case 'showed': return { ...l, app: { ...app, chat: app.chat.map((e) => (e.id === m.id ? { ...e, shows: m.shows } : e)) } }
    case 'draft': return { ...l, app: { ...app, draft: m.draft } }
    case 'versions': return { ...l, app: { ...app, versions: m.versions, at: m.at } }
    default: return l
  }
}

/** What you said that the server hasn't confirmed yet. */
export interface Pending { mid: string; folder: string; text: string; photos?: string[]; plan?: boolean; page?: string }
export const confirmed = (all: Pending[], m: Heard) => (m.type === 'chat' ? all.filter((p) => p.mid !== m.entry.mid) : m.type === 'app' ? all.filter((p) => p.folder !== m.folder || !m.chat.some((e) => e.mid === p.mid)) : all)

/** The version the one you see was made from, for Undo. The empty page an app starts with isn't one. */
export function before({ versions, at }: Pick<Open, 'versions' | 'at'>): Version | null {
  const i = versions.findIndex((v) => v.id === at), from = versions.find((v) => v.id === versions[i]?.from) ?? versions[i - 1]
  return from && !from.empty && from.what !== 'First version' ? from : null
}
/** The question that is waiting for you, if there is one. */
export const question = ({ chat, busy }: Pick<Open, 'chat' | 'busy'>): Entry | null => (!busy && chat.at(-1)?.options ? chat.at(-1)! : null)

/** What the server's setup prints for you to paste: its address, its key and, for exe.dev, a pass for its front door. */
export interface Door { url: string; key: string; pass?: string }
export function readCode(text: string): Door | null {
  const found = /evb1\.([A-Za-z0-9_-]+)/.exec(text.replace(/\s+/g, ''))
  if (!found) return null
  try {
    const d = JSON.parse(atob(found[1].replace(/-/g, '+').replace(/_/g, '/'))) as { u?: unknown; k?: unknown; p?: unknown }
    if (typeof d.u !== 'string' || typeof d.k !== 'string' || d.k.length < 24) return null
    // Your key only ever travels encrypted. A computer's own address is for tests.
    if (!/^wss:\/\/[\w.-]+(:\d+)?(\/[\w./-]*)?$/.test(d.u) && !/^ws:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(d.u)) return null
    return { url: d.u, key: d.k, ...(typeof d.p === 'string' && d.p && { pass: d.p }) }
  } catch {
    return null
  }
}

/** The only places an app with `trial` may change: its own files without the held ones, and its own parts of the iPhone test. */
export const allowedInTrial = (folder: string, path: string, { held, tour }: Trial) =>
  (allowed(folder, path) && !['src/apps/index.ts', 'src/apps/rules.ts'].includes(path) && !held.some((h) => path === h || (h.endsWith('/') && path.startsWith(h)))) || tour.some((t) => path === `.maestro/tour/${t}.yaml`)

/** The only places a finished app may change, so that nothing the server sends can touch another app, the checks or the workflows. */
export const allowed = (folder: string, path: string) =>
  /^[a-z]{2,24}$/.test(folder) && !path.includes('..') && !path.includes('//') && (path.startsWith(`src/apps/${folder}/`) || path.startsWith(`src/app/${folder}/`) || ['src/apps/index.ts', 'src/apps/rules.ts', 'supabase/functions/everything/index.ts'].includes(path))

/** Adds a finished app to one of the two lists of apps, or lists it under its new name. The phone works this out itself, so the server can't put anything else in there. */
export function listed(file: 'index.ts' | 'rules.ts', text: string, folder: string, name: string): string {
  const key = /^[A-Za-z]\w*$/.test(name) ? name : JSON.stringify(name)
  if (text.includes(`'./${folder}/`)) return file === 'index.ts' ? text : text.replace(new RegExp(`([{,]\\s*)(?:"[^"]*"|\\w+): ${folder}(?=\\s*[,}])`), (_, before: string) => `${before}${key}: ${folder}`)
  const at = text.lastIndexOf('\nimport ') + 1, end = text.indexOf('\n', at) + 1
  const line = file === 'index.ts' ? `import { ${folder} } from './${folder}/app'\n` : `import { rules as ${folder} } from './${folder}/ai'\n`
  const next = text.slice(0, end) + line + text.slice(end)
  return file === 'index.ts'
    ? next.replace(/(const all: App\[\] = \[[^\]]*)\]/, `$1, ${folder}]`)
    : next.replace(/(rules: Record<string, AppRules> = \{[^}]*?)\s*\}/, `$1, ${key}: ${folder} }`)
}

/** Who builds. Automatic leaves it to Claude Code. */
export const MODELS = ['Automatic', 'Opus', 'Sonnet', 'Haiku'] as const, EFFORTS = ['Automatic', 'Low', 'Medium', 'High'] as const

/** The drafts that aren't in Everything yet. A change to an app that is already here belongs to that app, and never becomes a second one beside it. */
export const unfinished = <T extends { folder: string }>(drafts: readonly T[], here: readonly string[]): T[] => drafts.filter((d) => !here.includes(d.folder))

/** What you asked for in Ask, waiting for the server. */
export interface Wish { name: string; wish: string }
export interface Data { wishes: Wish[]; /** Drafts, for the home screen. */ drafts: Pick<Card, 'folder' | 'name' | 'symbol' | 'color'>[]; /** Show unfinished apps on the home screen. */ home: boolean; model: (typeof MODELS)[number]; /** How long Claude thinks. */ effort: (typeof EFFORTS)[number] }
export const empty: Data = { wishes: [], drafts: [], home: true, model: 'Automatic', effort: 'Automatic' }
