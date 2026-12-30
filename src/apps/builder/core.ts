import type { SFSymbol } from 'sf-symbols-typescript'
import type { Packed } from './run'

// What the phone and the builder's server say to each other, and what the phone makes of it. No screens in here.

export interface Card { folder: string; name: string; symbol: SFSymbol; color: string; /** Not finished, or a finished one with changes you're trying. */ draft: boolean }
export interface Entry { id: number; who: 'you' | 'claude' | 'note'; text: string; at: number; /** Answers to tap, when this is a question. */ options?: string[]; /** Said while Claude was at work, and not read yet. */ waiting?: true }
export interface Version { id: string; what: string; at: number; /** When it went to Everything. */ kept?: number; /** The version it was made from. */ from?: string; /** The empty page a new app starts with. */ empty?: true }
export interface Draft extends Packed { /** The same code always has the same one. */ id: string }
export interface Open { folder: string; name: string; chat: Entry[]; versions: Version[]; /** The version you see. */ at: string | null; /** What is going on, in words. Empty when nothing is. */ busy: string; draft: Draft | null; /** An earlier version, only to look at. */ look?: { id: string; draft: Draft } | null }
export interface KeptFile { path: string; /** Null takes the file away. */ text: string | null }
export interface Finished { folder: string; /** The commit these files belong on. */ base: string; files: KeptFile[] }

export type Heard =
  | { type: 'apps'; apps: Card[] }
  | ({ type: 'app' } & Open)
  | { type: 'chat'; folder: string; entry: Entry }
  | { type: 'heard'; folder: string; id: number }
  | { type: 'look'; folder: string; id: string; draft: Draft }
  | { type: 'busy'; folder: string; busy: string }
  | { type: 'draft'; folder: string; draft: Draft }
  | { type: 'versions'; folder: string; versions: Version[]; at: string | null }
  | ({ type: 'finished' } & Finished)
  | { type: 'sorry'; folder?: string; about: string; message: string }

export interface Live { apps: Card[] | null; app: Open | null; /** Something that went wrong, in words. */ sorry: string }
export const nothing: Live = { apps: null, app: null, sorry: '' }

export function hear(l: Live, m: Heard): Live {
  if (m.type === 'apps') return { ...l, apps: m.apps }
  if (m.type === 'app') { const { type: _, ...app } = m; return { ...l, app, sorry: '' } }
  if (m.type === 'sorry') return { ...l, sorry: m.message }
  if (!l.app || l.app.folder !== m.folder) return l
  const app = l.app
  switch (m.type) {
    case 'chat': return { ...l, sorry: '', app: { ...app, chat: app.chat.some((e) => e.id === m.entry.id) ? app.chat : [...app.chat, m.entry] } }
    case 'heard': return { ...l, app: { ...app, chat: app.chat.map((e) => (e.id === m.id ? { ...e, waiting: undefined } : e)) } }
    case 'look': return { ...l, sorry: '', app: { ...app, look: { id: m.id, draft: m.draft } } }
    case 'busy': return { ...l, app: { ...app, busy: m.busy } }
    case 'draft': return { ...l, app: { ...app, draft: m.draft } }
    case 'versions': return { ...l, app: { ...app, versions: m.versions, at: m.at } }
    default: return l
  }
}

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

/** The only places a finished app may change, so that nothing the server sends can touch another app, the checks or the workflows. */
export const allowed = (folder: string, path: string) =>
  /^[a-z]{2,24}$/.test(folder) && !path.includes('..') && !path.includes('//') && (path.startsWith(`src/apps/${folder}/`) || path.startsWith(`src/app/${folder}/`) || ['src/apps/index.ts', 'src/apps/rules.ts', 'supabase/functions/everything/index.ts'].includes(path))

/** Adds a finished app to one of the two lists of apps. The phone works this out itself, so the server can't put anything else in there. */
export function listed(file: 'index.ts' | 'rules.ts', text: string, folder: string, name: string): string {
  if (text.includes(`'./${folder}/`)) return text
  const at = text.lastIndexOf('\nimport ') + 1, end = text.indexOf('\n', at) + 1
  const line = file === 'index.ts' ? `import { ${folder} } from './${folder}/app'\n` : `import { rules as ${folder} } from './${folder}/ai'\n`
  const next = text.slice(0, end) + line + text.slice(end)
  return file === 'index.ts'
    ? next.replace(/(const all: App\[\] = \[[^\]]*)\]/, `$1, ${folder}]`)
    : next.replace(/(rules: Record<string, AppRules> = \{[^}]*?)\s*\}/, `$1, ${/^[A-Za-z]\w*$/.test(name) ? name : JSON.stringify(name)}: ${folder} }`)
}

/** What you asked for in Ask, waiting for the server. */
export interface Wish { name: string; wish: string }
export interface Data { wishes: Wish[]; /** Drafts, for the home screen. */ drafts: Pick<Card, 'folder' | 'name' | 'symbol' | 'color'>[]; /** Show unfinished apps on the home screen. */ home: boolean }
export const empty: Data = { wishes: [], drafts: [], home: true }
