import * as WebBrowser from 'expo-web-browser'
import { useEffect } from 'react'
import { AppState } from 'react-native'
import { secrets } from '../../kit/secrets'
import { createStore, useStore } from '../../kit/store'
import type { Item } from './core/types'
import { plaid, PlaidError, type Keys } from './plaid'
import { addItems, applySync, removeItem, setItemError, setPending, store } from './store'

/** Said when a Canadian bank can't be found, instead of leaving you to wonder. */
export const NO_CANADA = 'Your Plaid account lists only American banks. To add a Canadian one, ask Plaid to turn on Canada.'
const STALE = 6 * 60 * 60 * 1000
const KEYS = 'bucketwise.plaid'
const tokenKey = (id: string) => `bucketwise.token.${id}`

function loadKeys(): Keys | null {
  try {
    return JSON.parse(secrets.get(KEYS) ?? 'null')
  } catch {
    return null
  }
}

/** What the bank connection is doing. Not saved. */
export const banks = createStore({ keys: loadKeys(), busy: false, message: '' })

function client() {
  const { keys } = banks.get()
  if (!keys) throw new PlaidError('NO_KEYS', 'Add your Plaid keys first.')
  return plaid(keys)
}

let running = false
/** One request at a time: a sign-in result can be collected only once. */
async function run(work: () => Promise<void>, quiet = false) {
  if (running) return
  running = true
  if (!quiet) banks.set((b) => ({ ...b, busy: true, message: '' }))
  try {
    await work()
  } catch (e) {
    if (!quiet || !(e instanceof PlaidError && e.code === 'OFFLINE')) banks.set((b) => ({ ...b, message: (e as Error).message }))
  } finally {
    running = false
    banks.set((b) => (b.busy ? { ...b, busy: false } : b))
  }
}

export async function saveKeys(keys: Keys) {
  await plaid(keys).check()
  secrets.set(KEYS, JSON.stringify(keys))
  banks.set((b) => ({ ...b, keys, message: '' }))
}
export function forgetKeys() {
  secrets.remove(KEYS)
  banks.set((b) => ({ ...b, keys: null, message: '' }))
}

async function syncItems(ids: string[]) {
  for (const id of ids) {
    const item = store.get().items.find((i) => i.id === id)
    if (!item) continue
    const token = secrets.get(tokenKey(id))
    if (!token) {
      store.set(setItemError(id, 'This connection did not carry over to this phone. Disconnect it, then connect again.'))
      continue
    }
    try {
      store.set(applySync(id, await client().sync(token, item.kind, item.cursor)))
    } catch (e) {
      // Trouble with this one bank is shown beside it. Anything else stops the refresh.
      if (!(e instanceof PlaidError) || ['OFFLINE', 'NO_KEYS', 'INVALID_API_KEYS'].includes(e.code)) throw e
      store.set(setItemError(id, e.code === 'ITEM_LOGIN_REQUIRED' ? e.code : e.message))
    }
  }
}

export const refresh = () => run(() => syncItems(store.get().items.map((i) => i.id)))

export const openSignIn = (url: string) => {
  // It returns when the page closes, which is when you are most likely done.
  WebBrowser.openBrowserAsync(url).then(() => (store.get().pending ? run(collect, true) : undefined)).catch(() => banks.set((b) => ({ ...b, message: 'The sign-in page could not be opened.' })))
}

export const connect = (kind: Item['kind'], item?: Item) =>
  run(async () => {
    const link = await client().startLink(kind, item ? (secrets.get(tokenKey(item.id)) ?? undefined) : undefined)
    store.set(setPending({ ...link, kind, itemId: item?.id }))
    openSignIn(link.url)
  })

export const disconnect = (item: Item) =>
  run(async () => {
    const token = secrets.get(tokenKey(item.id))
    if (token && !store.get().example) await client().remove(token)
    secrets.remove(tokenKey(item.id))
    store.set(removeItem(item.id))
  })

/** Picks up a finished bank sign-in and closes Plaid's page. */
async function collect() {
  const { pending } = store.get()
  if (!pending) return
  const close = async () => void (await WebBrowser.dismissBrowser())
  const quietClose = () => close().catch(() => {})
  try {
    const { finished, exited, items } = await client().linkResult(pending.linkToken)
    if (items.length && !pending.itemId) {
      for (const i of items) secrets.set(tokenKey(i.id), i.token)
      store.set(addItems(items, pending.kind))
      await quietClose()
      await syncItems(items.map((i) => i.id))
    } else if (finished) {
      store.set(setPending(null))
      await quietClose()
      if (!exited && pending.itemId) await syncItems([pending.itemId])
      else banks.set((b) => ({ ...b, message: `Nothing was connected. ${pending.noCanada ? NO_CANADA : 'You can try again any time.'}` }))
    }
  } catch (e) {
    if (e instanceof PlaidError && ['INVALID_LINK_TOKEN', 'INVALID_PUBLIC_TOKEN'].includes(e.code)) {
      store.set(setPending(null))
      throw new Error('That sign-in expired. Connect again.')
    }
    throw e
  }
}

/** Keeps bank data fresh while Bucketwise is open. */
export function useBankUpdates() {
  const { pending, items, example } = useStore(store)
  const active = Boolean(useStore(banks).keys) && !example

  // Refresh on opening, and on coming back, when the numbers are old.
  useEffect(() => {
    if (!active) return
    const check = () => {
      const { items } = store.get()
      const old = items.some((i) => !i.error && i.lastSynced && Date.now() - Date.parse(i.lastSynced) > STALE)
      if (AppState.currentState === 'active' && old) void run(() => syncItems(items.map((i) => i.id)), true)
    }
    check()
    const sub = AppState.addEventListener('change', check)
    return () => sub.remove()
  }, [active])

  // Plaid needs a little while to gather a new account's history, so look again until it arrives.
  const waiting = items.filter((i) => i.kind === 'bank' && !i.error && !i.lastSynced).map((i) => i.id).join()
  const linking = Boolean(pending)
  useEffect(() => {
    if (!active || !(linking || waiting)) return
    // Often at first, then less and less, so an unfinished sign-in doesn't keep the phone busy.
    let timer: ReturnType<typeof setTimeout> | undefined, wait = linking ? 3000 : 10_000, over = false
    const later = () => {
      clearTimeout(timer)
      if (over) return
      timer = setTimeout(async () => {
        if (AppState.currentState === 'active') await run(linking ? collect : () => syncItems(waiting.split(',')), true)
        wait = Math.min(linking ? 10_000 : 60_000, wait * 1.15)
        later()
      }, wait)
    }
    later()
    // Coming back from the bank's page is the moment it is most likely done.
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return
      wait = 3000
      later()
    })
    return () => {
      over = true
      clearTimeout(timer)
      sub.remove()
    }
  }, [active, linking, waiting])
}
