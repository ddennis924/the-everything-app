import * as Crypto from 'expo-crypto'
import { useEffect } from 'react'
import { AppState } from 'react-native'
import { apps as all } from '../apps'
import type { Copied } from '../kit/actions'
import { copied as hasCopy } from '../kit/app'
import { secrets } from '../kit/secrets'
import { storage } from '../kit/storage'
import { createStore } from '../kit/store'
import type { FromServer, FullCopy, ToServer } from '../server/server'
import { arrived } from './ask'

// Keeps a copy of your data on your own server. The phone is always right and works without it:
// changes go up a few seconds after you make them, and changes from the Claude app come down when the app opens.

const KEY = 'server.key', STATE = 'server'
interface Kept {
  url: string
  /** For each app, the last change from the server that was made here. */ seen: Record<string, number>
  /** What still has to be sent. */ main: Record<string, boolean>
  apart: Record<string, boolean>
}
const nothing: Kept = { url: '', seen: {}, main: {}, apart: {} }
const load = (): Kept => {
  try {
    return { ...nothing, ...JSON.parse(storage.get(STATE) ?? '{}') }
  } catch {
    return nothing
  }
}
const kept = createStore<Kept>(load(), (k) => storage.set(STATE, JSON.stringify(k)))
export const server = createStore({ url: kept.get().url, problem: '', last: null as Date | null })
const tell = () => hasCopy.set(() => Boolean(server.get().url))
tell()
server.subscribe(tell)
const copied: [string, Copied][] = all.map((a) => [a.name, a])

class Trouble extends Error {}

/** The key your phone and server share. It is made here, once. */
export function serverKey(): string {
  const old = secrets.get(KEY)
  if (old) return old
  const key = [...Crypto.getRandomBytes(32)].map((b) => b.toString(16).padStart(2, '0')).join('')
  secrets.set(KEY, key)
  return key
}
/** Claude's own key. The server works out the same one. */
export const keyForClaude = () => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${serverKey()}:claude`)
export const claudeAddress = (url: string) => `${url}/mcp`

async function call<T>(url: string, path: string, method: string, body?: object): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${url}/${path}`, { method, headers: { 'x-api-key': serverKey(), 'content-type': 'application/json' }, body: body && JSON.stringify(body) })
  } catch {
    throw new Trouble("Couldn't reach your server.")
  }
  if (res.status === 401) throw new Trouble('Your server has a different key. Copy the key again and save it there.')
  if (res.status === 503) throw new Trouble('Your server has no key yet. Save it there as EVERYTHING_KEY.')
  if (!res.ok) throw new Trouble(res.status === 404 ? 'There is no Everything server at that address.' : 'Your server had a problem. Try again in a minute.')
  return res.json() as Promise<T>
}

const zone = Intl.DateTimeFormat().resolvedOptions().timeZone

let running: Promise<void> | null = null
/** Sends what changed and makes what was asked for. One at a time. */
export const exchange = (): Promise<void> => (running ??= exchangeNow().finally(() => (running = null)))
async function exchangeNow() {
  const { url } = kept.get()
  if (!url) return
  try {
    // A second round sends the result of what just came in.
    for (let round = 0; round < 3; round++) {
      const { seen, main, apart } = kept.get(), sending: ToServer = { zone, apps: {} }, sent = new Map<string, unknown>()
      for (const [name, a] of copied) {
        const d = a.store.get() as Record<string, unknown>
        if (a.example(d)) continue
        sent.set(name, d)
        const rest = Object.fromEntries(Object.entries(d).filter(([k]) => !a.apart.includes(k) && !a.leaveOut.includes(k)))
        sending.apps[name] = { seen: seen[name] ?? 0, ...((main[name] || apart[name]) && { main: rest }), ...(apart[name] && { apart: Object.fromEntries(a.apart.map((k) => [k, d[k]])) }) }
      }
      if (!sent.size) return
      const got = await call<FromServer>(url, 'sync', 'POST', sending)
      let more = false
      for (const [name, a] of copied) {
        // An app newer than your server is unknown there. It waits, and goes up once the server is updated.
        const there = got.apps[name]
        if (!there) continue
        const { asked } = there
        if (sent.has(name) && !there.has) {
          // The server has lost its copy, so it needs all of it again.
          kept.set((k) => ({ ...k, main: { ...k.main, [name]: true }, apart: { ...k.apart, [name]: true } }))
          more = true
          continue
        }
        if (sent.has(name) && a.store.get() === sent.get(name)) kept.set((k) => ({ ...k, main: { ...k.main, [name]: false }, apart: { ...k.apart, [name]: false } }))
        if (!asked.length) continue
        arrived(asked.map((x) => x.step))
        kept.set((k) => ({ ...k, seen: { ...k.seen, [name]: asked.at(-1)!.id }, main: { ...k.main, [name]: true } }))
        more = true
      }
      if (!more) break
    }
    server.set((s) => ({ ...s, problem: '', last: new Date() }))
  } catch (e) {
    server.set((s) => ({ ...s, problem: e instanceof Trouble ? e.message : 'Something went wrong while copying to your server.' }))
  }
}

/** Accepts a Supabase project's address as well as the full one. */
export const tidyAddress = (text: string) => {
  const url = text.trim().replace(/\/+$/, '').replace(/^(?!https?:\/\/)/, 'https://')
  return /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) ? `${url}/functions/v1/everything` : url
}

/** Both sides have something, and only you know which one is right. */
export class Which extends Error {}

/** Connects to your server. A phone with nothing on it takes over the copy that is there. */
export async function connectServer(text: string, keep?: 'phone' | 'server') {
  const url = tidyAddress(text)
  if (!url.startsWith('https://')) throw new Trouble('Enter an address that starts with https.')
  const copy = await call<FullCopy>(url, 'copy', 'GET')
  const { apps } = await call<FromServer>(url, 'sync', 'POST', { apps: Object.fromEntries(copied.map(([name]) => [name, { seen: 0 }])) } satisfies ToServer)
  // The first time, one side would replace the other. Never do that without asking.
  if (!keep && kept.get().url !== url && copied.some(([name, a]) => copy[name] && !a.fresh(a.store.get()))) throw new Which()
  const old = kept.get(), next: Kept = { ...nothing, url }
  for (const [name, a] of copied) {
    const there = copy[name], take = Boolean(there) && keep !== 'phone' && (keep === 'server' || a.fresh(a.store.get()))
    if (take) a.store.set((d: object) => ({ ...d, ...there!.data }))
    // What was asked for before this phone connected is already in its data, unless it just took the copy.
    next.seen[name] = take ? there!.seen : there && old.url === url && old.seen[name] !== undefined ? old.seen[name] : (apps[name]?.asked.at(-1)?.id ?? 0)
    next.main[name] = next.apart[name] = !take
  }
  await running // One for the old address would mark the new one as up to date.
  kept.set(() => next)
  server.set(() => ({ url, problem: '', last: null }))
  await exchange()
}

/** Deletes the server's copy and stops sending. Everything stays on the phone. */
export async function disconnectServer() {
  const { url } = kept.get()
  // Nothing new may start, and what is on its way has to land first, or it would put the copy back.
  kept.set(() => nothing)
  await running
  const gone = await call(url, 'copy', 'DELETE').then(() => true, () => false)
  await secrets.remove(KEY)
  kept.set(() => nothing)
  server.set(() => ({ url: '', problem: gone ? '' : "Disconnected, but your server couldn't be reached to delete its copy. Delete the project in Supabase to be sure.", last: null }))
}

/** Keeps the copy up to date while the app is open. Without a server it does nothing. */
export function useServer() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const later = () => {
      clearTimeout(timer)
      if (kept.get().url) timer = setTimeout(() => void exchange(), 5000)
    }
    const stops = copied.map(([name, a]) => {
      let last = a.store.get() as Record<string, unknown>
      return a.store.subscribe(() => {
        const now = a.store.get() as Record<string, unknown>, long = a.apart.some((k) => now[k] !== last[k])
        last = now
        const { url, main, apart } = kept.get()
        if (!url) return
        if (!main[name] || (long && !apart[name])) kept.set((k) => ({ ...k, main: { ...k.main, [name]: true }, apart: { ...k.apart, [name]: long || apart[name] } }))
        later()
      })
    })
    void exchange()
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' || (state === 'background' && Object.values(kept.get().main).some(Boolean))) {
        clearTimeout(timer)
        void exchange()
      }
    })
    return () => {
      clearTimeout(timer)
      sub.remove()
      for (const stop of stops) stop()
    }
  }, [])
}
