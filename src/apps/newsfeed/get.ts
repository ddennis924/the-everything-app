import { useEffect } from 'react'
import { AppState } from 'react-native'
import { createStore } from '../../kit/store'
import { feedFrom, feedIn, readFeed, type Feed } from './core/feed'
import type { Check, Data } from './core/types'
import { arrive, store, type Got } from './store'

// Fetches feeds, only while you have Newsfeed open. Nothing runs in the background, and a site is asked only for what is newer.

const MINUTE = 60_000, FRESH = 30 * MINUTE, AGAIN = 5 * MINUTE
/** For the test build: a stand-in that has made-up stories. */
const STAND_IN = process.env.EXPO_PUBLIC_TEST_FEEDS

export const getting = createStore({ busy: false, /** Nothing at all could be reached. */ offline: false })

class Trouble extends Error {}
class NoConnection extends Trouble {}

async function page(url: string, headers: Record<string, string> = {}): Promise<{ status: number; text: string; etag?: string; modified?: string }> {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 15_000)
  try {
    const res = await fetch(STAND_IN ? `${STAND_IN}/feed?of=${encodeURIComponent(url)}` : url, { headers: { accept: 'application/rss+xml, application/atom+xml, text/xml, text/html;q=0.8', ...headers }, credentials: 'omit', cache: 'no-store', signal: stop.signal })
    return { status: res.status, text: res.status === 304 ? '' : await res.text(), etag: res.headers.get('etag') ?? undefined, modified: res.headers.get('last-modified') ?? undefined }
  } catch {
    throw new NoConnection("Couldn't be reached.")
  } finally {
    clearTimeout(timer)
  }
}
const refused = (status: number) => (status === 404 || status === 410 ? "Its feed isn't there right now." : status === 401 || status === 403 ? "It doesn't let other apps read it." : status === 429 ? 'It asked to be left alone for a while.' : 'It had a problem of its own.')

/** Finds the feed of a page and reads it. Throws an error with words for you. */
export async function look(address: string, known?: Check): Promise<{ feed: Feed | null; url: string; etag?: string; modified?: string }> {
  const start = known?.feed || feedFrom(address), now = Date.now()
  const got = await page(start, { ...(known?.etag && { 'if-none-match': known.etag }), ...(known?.modified && { 'if-modified-since': known.modified }) })
  if (got.status === 304) return { feed: null, url: start, etag: known?.etag, modified: known?.modified }
  if (got.status >= 400) throw new Trouble(refused(got.status))
  const feed = readFeed(got.text, start, now)
  if (feed) return { feed, url: start, etag: got.etag, modified: got.modified }
  const url = feedIn(got.text, address)
  if (!url || url === start) throw new Trouble("It doesn't share a feed, so it can only be a link.")
  const next = await page(url)
  if (next.status >= 400) throw new Trouble(refused(next.status))
  const found = readFeed(next.text, url, now)
  if (!found) throw new Trouble("It doesn't share a feed, so it can only be a link.")
  return { feed: found, url, etag: next.etag, modified: next.modified }
}

/** Sources whose turn it is. One that just failed waits less than one that worked. */
export const due = ({ sources, checks }: Data, now: number) =>
  sources.filter((s) => !s.onlyLink).map((s) => s.address).filter((a) => {
    const c = checks[a]
    return !c || now - c.tried > (c.problem ? AGAIN : FRESH) || c.tried > now
  })

let running: Promise<void> | null = null
/** Brings in what is new. `all` asks every source, for when you pull the page down. */
export const refresh = (all = false): Promise<void> => (running ??= bring(all).finally(() => (running = null)))
async function bring(all: boolean) {
  const { sources, checks } = store.get(), now = Date.now(), list = all ? sources.filter((s) => !s.onlyLink).map((s) => s.address) : due(store.get(), now)
  if (!list.length) return
  getting.set((g) => ({ ...g, busy: true }))
  const got: Got[] = [], waiting = [...list]
  let unreached = 0
  // A few at a time, so a slow site doesn't hold up the rest. Everything is shown at once, so the page moves once.
  const worker = async () => {
    for (let address = waiting.shift(); address; address = waiting.shift()) {
      const old = checks[address]
      try {
        const { feed, url, etag, modified } = await look(address, old)
        got.push({ address, feed, check: { feed: url, at: now, tried: now, problem: '', etag, modified } })
      } catch (e) {
        if (e instanceof NoConnection) unreached++
        got.push({ address, feed: null, check: { ...(old ?? { feed: '', at: 0 }), tried: now, problem: e instanceof Trouble ? e.message : "Its feed couldn't be read." } })
      }
    }
  }
  await Promise.all(Array.from({ length: 5 }, worker))
  const offline = unreached === list.length
  // Being offline is nobody's fault, so it isn't kept against a source. The next time you open the app, it tries again.
  if (!offline) store.set(arrive(got, now))
  getting.set(() => ({ busy: false, offline }))
}

/** Keeps the feed fresh while it is open: when you come in, come back, or add a source. */
export function useFresh() {
  useEffect(() => {
    void refresh()
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh()
    })
    let sources = store.get().sources
    const stop = store.subscribe(() => {
      const now = store.get().sources
      if (now === sources) return
      sources = now
      // One added while others come in waits for them.
      void (running ?? Promise.resolve()).then(() => refresh())
    })
    return () => {
      sub.remove()
      stop()
    }
  }, [])
}
