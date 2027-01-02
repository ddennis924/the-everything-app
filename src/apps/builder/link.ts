import { useEffect } from 'react'
import { AppState } from 'react-native'
import { createStore } from '../../kit/store'
import { confirmed, hear, nothing, type Finished, type Heard, type Live, type Open, type Pending } from './core'
import { door, store } from './store'
import { putBack } from './unsent'

// The line to your server. It is open only while a page of the builder is, so it costs no battery the rest of the time.

export const live = createStore<Live>(nothing)
/** Photos you sent before, as they come back from your server. */
export const photos = createStore<Record<string, string>>({})
export const photoKey = (folder: string, id: number, n: number) => `${folder} ${id} ${n}`
/** What you said and the server hasn't confirmed. It goes again when the line is back. */
export const pending = createStore<Pending[]>([])
/** Whether the line is open. 'refused' means the server didn't take the key. */
export const line = createStore<'off' | 'trying' | 'open' | 'refused'>('off')

let ws: WebSocket | null = null, wait = 500, again: ReturnType<typeof setTimeout> | undefined, users = 0, folder: string | null = null
/** Who waits for an answer: a new app, or the finished files. */
let waiting: { for: 'app' | 'finished'; /** What was asked. With a name of its own it can be asked again. */ m: { type: string; mid?: string }; good: (m: any) => void; bad: (e: Error) => void } | null = null
const settle = (e: Error) => { waiting?.bad(e); waiting = null }
/** The line is gone. A new app is asked for again when it is back, because the server knows it by its name. */
const lost = () => { if (!users || !waiting?.m.mid) settle(new Error('The connection was lost. Try again.')) }

export function send(m: { type: string; [key: string]: unknown }): boolean {
  if (ws?.readyState !== 1 || line.get() !== 'open') return false
  ws.send(JSON.stringify(m))
  return true
}

function connect() {
  const d = door.get()
  clearTimeout(again)
  if (!d || ws || !users) return
  line.set(() => 'trying')
  // React Native's own third part: exe.dev lets nobody through its front door without this pass.
  const Socket = WebSocket as unknown as new (url: string, protocols?: string[], options?: { headers: Record<string, string> }) => WebSocket
  const mine = (ws = d.pass ? new Socket(d.url, undefined, { headers: { 'X-Exedev-Authorization': `Bearer ${d.pass}` } }) : new Socket(d.url))
  mine.onopen = () => mine.send(JSON.stringify({ type: 'hello', key: d.key, can: ['trial'] }))
  mine.onmessage = (e) => {
    let m: Heard
    try { m = JSON.parse(String(e.data)) as Heard } catch { return }
    if (line.get() !== 'open') {
      line.set(() => 'open')
      wait = 500
      if (folder) mine.send(JSON.stringify({ type: 'open', folder }))
      if (waiting?.m.mid) mine.send(JSON.stringify(waiting.m))
    }
    if (m.type === 'photo') {
      const { folder, id, n, data } = m
      return photos.set((p) => ({ ...p, [photoKey(folder, id, n)]: `data:image/jpeg;base64,${data}` }))
    }
    live.set((l) => hear(l, m))
    if (pending.get().length) {
      pending.set((p) => confirmed(p, m))
      // Only after the server said what it has.
      if (m.type === 'app') for (const p of pending.get()) if (p.folder === m.folder) deliver(p)
      if (m.type === 'sorry' && m.about === 'say') {
        // It wasn't taken, so your words go back into the box.
        for (const p of pending.get()) if (p.mid === m.mid) putBack(p.folder, p.text, p)
        pending.set((all) => all.filter((p) => p.mid !== m.mid))
      }
    }
    if (m.type === 'apps') {
      const drafts = m.apps.filter((a) => a.draft).map(({ folder, name, symbol, color }) => ({ folder, name, symbol, color }))
      if (JSON.stringify(drafts) !== JSON.stringify(store.get().drafts)) store.set((s) => ({ ...s, drafts }))
    }
    if (waiting && (m.type === waiting.for || (m.type === 'sorry' && (m.about === 'new' || m.about === 'keep')))) {
      const { good, bad } = waiting
      waiting = null
      if (m.type === 'sorry') bad(new Error(m.message))
      else good(m)
    }
  }
  mine.onclose = (e) => {
    if (ws !== mine) return
    ws = null
    if (e.code === 4001) { settle(new Error("Your server doesn't accept this iPhone any more.")); return line.set(() => 'refused') }
    lost()
    line.set(() => (users ? 'trying' : 'off'))
    if (users && AppState.currentState !== 'background') again = setTimeout(connect, (wait = Math.min(wait * 2, 15_000)))
  }
}
function hangUp() {
  clearTimeout(again)
  const was = ws
  ws = null
  was?.close()
  lost()
  line.set(() => 'off')
}
let watching: { remove(): void } | undefined, stayed = false
function moved(to: string) {
  // A line that was left open may be dead without knowing it.
  if (to === 'active') { wait = 500; if (stayed) reconnect(); else connect(); stayed = false }
  // iOS gives a few seconds after you leave, which is often enough for an app you're keeping.
  if (to === 'background') { if (waiting?.for === 'finished') stayed = true; else hangUp() }
}
/** Keeps the line open until you let go, also when the page it was for is closed. */
export function hold() {
  users++
  watching ??= AppState.addEventListener('change', moved)
  connect()
  return () => {
    users--
    // The next page may already be on its way.
    setTimeout(() => { if (users) return; watching?.remove(); watching = undefined; hangUp() }, 1000)
  }
}
export function reconnect() { hangUp(); wait = 500; connect() }

/** Keeps the line open while a page is. */
export const useLine = () => useEffect(hold, [])

/** Follows one app. Null when you leave it. */
export function follow(to: string | null) {
  if (folder === to) return
  if (!to) send({ type: 'close' })
  folder = to
  if (!to) return
  if (live.get().app?.folder !== to) {
    live.set((l) => ({ ...l, app: null }))
    // Photos of the app you left would only take up room.
    photos.set(() => ({}))
  }
  // Also when you come back to the same one: the server stopped telling about it.
  send({ type: 'open', folder: to })
}

/** Shows an earlier version, or the newest again with null. */
export function lookAt(id: string | null) {
  live.set((l) => ({ ...l, app: l.app && { ...l.app, look: null } }))
  return !id || send({ type: 'look', folder, id })
}

const ask = <T>(what: 'app' | 'finished', m: { type: string; mid?: string; [key: string]: unknown }) => new Promise<T>((good, bad) => {
  settle(new Error('Something else came first.'))
  waiting = { for: what, m, good, bad }
  if (send(m)) return
  const no = () => { if (waiting?.m === m) settle(new Error("Your server can't be reached right now.")) }
  // The line may still be opening, such as when you come back to an app you were keeping. It is asked as soon as it is open.
  if (what === 'finished' && m.mid) setTimeout(() => { if (line.get() !== 'open') no() }, 20_000)
  else no()
})
/** What goes along with your words: photos in base64, and whether you want the plan first. */
export interface More { photos?: string[]; plan?: boolean; /** The page you're looking at, when it isn't the app. Empty for all of them. */ page?: string }
function along({ photos, plan, page }: More) {
  const { can } = live.get(), { model, effort } = store.get()
  return { ...(can.includes('photos') && photos?.length && { photos }), ...(can.includes('plan') && plan && { plan }), ...(can.includes('model') && { model: model.toLowerCase(), effort: effort.toLowerCase() }), ...(can.includes('pages') && { sees: true, ...(page !== undefined && { page }) }) }
}
const name = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
/** Says something to Claude about an app. */
export function say(to: string, text: string, more: More = {}): boolean {
  if (!live.get().can.includes('mid')) return send({ type: 'say', folder: to, text, ...along(more) })
  const p = { mid: name(), folder: to, text, ...more }
  if (!deliver(p)) return false
  pending.set((all) => [...all, p])
  return true
}
const deliver = ({ mid, folder, text, ...more }: Pending) => send({ type: 'say', folder, mid, text, ...along(more) })
/** Does the last thing you said once more. */
export const retry = (of: string) => send({ type: 'again', folder: of })
/** Makes a new app and tells Claude what it should be. */
export const start = (called: string, wish: string, more: More = {}) => ask<Open>('app', { type: 'new', name: called, wish, ...along(more), ...(live.get().can.includes('mid') && { mid: name() }) }).then((a) => { folder = a.folder; return a })
/** The files to keep. `quick` leaves the checks to GitHub, so this takes seconds. An older server does them first. */
export const finish = (of: string) => ask<Finished>('finished', { type: 'keep', folder: of, quick: true, mid: name() })
