import { useEffect } from 'react'
import { AppState } from 'react-native'
import { createStore } from '../../kit/store'
import { hear, nothing, type Finished, type Heard, type Live, type Open } from './core'
import { door, store } from './store'

// The line to your server. It is open only while a page of the builder is, so it costs no battery the rest of the time.

export const live = createStore<Live>(nothing)
/** Photos you sent before, as they come back from your server. */
export const photos = createStore<Record<string, string>>({})
export const photoKey = (folder: string, id: number, n: number) => `${folder} ${id} ${n}`
/** Whether the line is open. 'refused' means the server didn't take the key. */
export const line = createStore<'off' | 'trying' | 'open' | 'refused'>('off')

let ws: WebSocket | null = null, wait = 500, again: ReturnType<typeof setTimeout> | undefined, users = 0, folder: string | null = null
/** Who waits for an answer: a new app, or the finished files. */
let waiting: { for: 'app' | 'finished'; good: (m: any) => void; bad: (e: Error) => void } | null = null
const settle = (e: Error) => { waiting?.bad(e); waiting = null }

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
  mine.onopen = () => mine.send(JSON.stringify({ type: 'hello', key: d.key }))
  mine.onmessage = (e) => {
    let m: Heard
    try { m = JSON.parse(String(e.data)) as Heard } catch { return }
    if (line.get() !== 'open') {
      line.set(() => 'open')
      wait = 500
      if (folder) mine.send(JSON.stringify({ type: 'open', folder }))
    }
    if (m.type === 'photo') {
      const { folder, id, n, data } = m
      // The last twenty are enough: an older one comes again when you scroll to it.
      return photos.set((p) => Object.fromEntries([...Object.entries(p).slice(-19), [photoKey(folder, id, n), `data:image/jpeg;base64,${data}`]]))
    }
    live.set((l) => hear(l, m))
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
    settle(new Error('The connection was lost. Try again.'))
    if (e.code === 4001) return line.set(() => 'refused')
    line.set(() => (users ? 'trying' : 'off'))
    if (users && AppState.currentState !== 'background') again = setTimeout(connect, (wait = Math.min(wait * 2, 15_000)))
  }
}
function hangUp() {
  clearTimeout(again)
  const was = ws
  ws = null
  was?.close()
  settle(new Error('The connection was lost. Try again.'))
  line.set(() => 'off')
}
export function reconnect() { hangUp(); wait = 500; connect() }

/** Keeps the line open while a page is. */
export function useLine() {
  useEffect(() => {
    users++
    connect()
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') { wait = 500; connect() }
      if (s === 'background') hangUp()
    })
    return () => {
      sub.remove()
      users--
      // The next page may already be on its way.
      setTimeout(() => { if (!users) hangUp() }, 1000)
    }
  }, [])
}

/** Follows one app. Null when you leave it. */
export function follow(to: string | null) {
  if (folder === to) return
  if (!to) send({ type: 'close' })
  folder = to
  if (to && live.get().app?.folder !== to) {
    live.set((l) => ({ ...l, app: null }))
    send({ type: 'open', folder: to })
  }
}

/** Shows an earlier version, or the newest again with null. */
export function lookAt(id: string | null) {
  live.set((l) => ({ ...l, app: l.app && { ...l.app, look: null } }))
  return !id || send({ type: 'look', folder, id })
}

const ask = <T>(what: 'app' | 'finished', m: { type: string; [key: string]: unknown }) => new Promise<T>((good, bad) => {
  settle(new Error('Something else came first.'))
  waiting = { for: what, good, bad }
  if (!send(m)) settle(new Error("Your server can't be reached right now."))
})
/** What goes along with your words: photos in base64, and whether you want the plan first. */
export interface More { photos?: string[]; plan?: boolean }
function along({ photos, plan }: More) {
  const { can } = live.get(), { model, effort } = store.get()
  return { ...(can.includes('photos') && photos?.length && { photos }), ...(can.includes('plan') && plan && { plan }), ...(can.includes('model') && { model: model.toLowerCase(), effort: effort.toLowerCase() }) }
}
/** Says something to Claude about an app. */
export const say = (to: string, text: string, more: More = {}) => send({ type: 'say', folder: to, text, ...along(more) })
/** Makes a new app and tells Claude what it should be. */
export const start = (name: string, wish: string, more: More = {}) => ask<Open>('app', { type: 'new', name, wish, ...along(more) }).then((a) => { folder = a.folder; return a })
export const finish = (of: string) => ask<Finished>('finished', { type: 'keep', folder: of })
