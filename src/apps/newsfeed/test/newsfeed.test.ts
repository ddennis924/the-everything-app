import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { linesOf, make, tryOut, undo, type Apps, type Step } from '../../../kit/actions'
import { createStore } from '../../../kit/store'
import { rules, untouched } from '../ai'
import { feedFrom, feedIn, readFeed, when } from '../core/feed'
import type { Data, Settings, Source, Story } from '../core/types'
import { shown } from '../core/view'
import { due, getting, look, refresh } from '../get'
import { arrive, DAY, emptyData, markRead, newSource, store, tidyAddress } from '../store'

const NOW = Date.UTC(2027, 0, 5, 12)
const story = (n: number, part: Partial<Story> = {}): Story => ({ id: `https://a.example/${n}`, from: 'https://a.example', title: `Story ${n}`, link: `https://a.example/${n}`, text: '', picture: '', at: NOW - n * 60_000, ...part })
const data = (part: Partial<Data> = {}): Data => ({ ...emptyData(), sources: [{ ...newSource('Paper', 'https://a.example'), id: 'a' }, { ...newSource('Channel', 'https://www.youtube.com/@some'), id: 'b' }], stories: [1, 2, 3].map((n) => story(n)), ...part })
const step = (name: string, details: Record<string, unknown>): Step => ({ app: 'Newsfeed', do: name, with: details })
const apps = (d = data()): Apps => ({ Newsfeed: { ...rules, store: createStore(d) } })
const after = (d: Data, ...steps: Step[]) => tryOut(apps(d), steps).get('Newsfeed') as Data

const RSS = `<?xml version="1.0"?><rss xmlns:media="m" xmlns:atom="a"><channel><title>A &amp; B</title><link>https://a.example</link><atom:link rel="self" href="https://a.example/rss"/>
<item><title><![CDATA[Banks &amp; <b>rates</b>: it&#8217;s 1 < 2]]></title><link>https://a.example/1?id=7&amp;utm_source=x&amp;ftcamp=y</link><description>&lt;p&gt;First &lt;a href="x"&gt;lines&lt;/a&gt;.&lt;/p&gt;</description><pubDate>Tue, 05 Jan 2027 08:30:00 +0100</pubDate><media:thumbnail url="http://i.example/p.jpg?a=1&amp;b=2"/></item>
<item><title>No date</title><guid isPermaLink="true">https://a.example/2</guid></item>
<item><title></title><link>https://a.example/3</link></item><item><title>Odd</title><link>javascript:alert(1)</link></item></channel></rss>`
const ATOM = `<feed xmlns:yt="y" xmlns:media="m" xmlns="http://www.w3.org/2005/Atom"><title>Channel</title><entry><yt:videoId>abc</yt:videoId><title>A video</title><link rel="alternate" href="https://www.youtube.com/watch?v=abc"/><published>2027-01-04T10:00:00+00:00</published><updated>2027-01-05T10:00:00+00:00</updated><media:group><media:thumbnail url="https://i1.ytimg.com/vi/abc/hqdefault.jpg" width="480"/><media:description>Links</media:description></media:group></entry></feed>`

it('reads RSS the way sites really write it', () => {
  const feed = readFeed(RSS, 'https://a.example/rss', NOW)!
  expect(feed.title).toBe('A & B')
  expect(feed.stories).toEqual([
    { id: 'https://a.example/1?id=7', title: 'Banks & rates : it’s 1 < 2', link: 'https://a.example/1?id=7&utm_source=x&ftcamp=y', text: 'First lines .', picture: 'https://i.example/p.jpg?a=1&b=2', at: Date.UTC(2027, 0, 5, 7, 30) },
    { id: 'https://a.example/2', title: 'No date', link: 'https://a.example/2', text: '', picture: '', at: NOW },
  ])
})
it('reads a YouTube channel', () => {
  expect(readFeed(ATOM, 'https://www.youtube.com/feeds', NOW)!.stories).toEqual([{ id: 'https://www.youtube.com/watch?v=abc', title: 'A video', link: 'https://www.youtube.com/watch?v=abc', text: '', picture: 'https://i1.ytimg.com/vi/abc/hqdefault.jpg', at: Date.UTC(2027, 0, 4, 10), video: true }])
  expect(readFeed('<!doctype html><html><head></head></html>', '', NOW)).toBeNull()
})
it('understands the dates feeds use, and never guesses one', () => {
  expect(when('Mon, 04 Jan 27 09:05 EST')).toBe(Date.UTC(2027, 0, 4, 14, 5))
  expect(when('2027-01-04T10:00:00Z')).toBe(Date.UTC(2027, 0, 4, 10))
  expect(when('yesterday')).toBeNull()
})
it('finds the feed behind an address', () => {
  expect(tidyAddress('ft.com/markets/')).toBe('https://ft.com/markets')
  expect(tidyAddress('@some.one')).toBe('https://www.youtube.com/@some.one')
  expect(tidyAddress('r/bicycling')).toBe('https://www.reddit.com/r/bicycling')
  expect(tidyAddress('not an address')).toBe('')
  expect(feedFrom('https://ft.com/markets')).toBe('https://www.ft.com/markets?format=rss')
  const id = 'UC1234567890123456789012'
  expect(feedFrom(`https://www.youtube.com/channel/${id}`)).toContain(`channel_id=${id}`)
  expect(feedIn(`<script>{"externalId":"${id}"}</script>`, 'https://www.youtube.com/@some')).toContain(`channel_id=${id}`)
  expect(feedIn('<link rel="alternate" type="application/rss+xml" href="/feed.xml">', 'https://b.example/blog')).toBe('https://b.example/feed.xml')
})

it('shows each story once, without what you hid', () => {
  const twice = data({ sources: [...data().sources, { ...newSource('Other', 'https://c.example'), id: 'c' }], stories: [story(1), story(1, { from: 'https://c.example' }), story(2, { title: 'Rain in Spain' }), story(3, { title: 'What AI did' }), story(4, { from: 'https://www.youtube.com/@some', link: 'https://www.youtube.com/shorts/x' })] })
  expect(shown(twice).map((s) => s.title)).toEqual(['Story 1', 'Rain in Spain', 'What AI did'])
  expect(shown({ ...twice, settings: { pictures: true, shorts: true, hide: ['ai'] } }).map((s) => s.title)).toEqual(['Story 1', 'Rain in Spain', 'Story 4'])
  const few = data({ sources: data().sources.map((s) => ({ ...s, mostADay: 2 })) })
  expect(shown(few)).toHaveLength(2)
  expect(shown(few, 'a')).toHaveLength(3)
})
it('adds what is new, and drops what is old or no longer yours', () => {
  const d = data({ stories: [story(1), story(2, { at: NOW - 70 * DAY }), story(3, { from: 'https://gone.example' })], read: ['https://a.example/1', 'https://a.example/2'] })
  const check = { feed: 'f', at: NOW, tried: NOW, problem: '' }
  const next = arrive([{ address: 'https://a.example', check, feed: { title: '', stories: [story(1, { at: NOW, title: 'Story 1, corrected' }), story(0)] } }, { address: 'https://gone.example', check, feed: null }], NOW)(d)
  expect(next.stories.map((s) => [s.title, s.at])).toEqual([['Story 0', NOW], ['Story 1, corrected', NOW - 60_000]])
  expect(Object.keys(next.checks)).toEqual(['https://a.example'])
  expect(next.read).toEqual(['https://a.example/1'])
})

it('keeps the last videos of a channel that seldom posts, and does not count Shorts', () => {
  const v = (n: number, short = false) => story(n, { at: NOW - n * DAY, link: `https://www.youtube.com/${short ? 'shorts/' : 'watch?v='}${n}` })
  const d = arrive([], NOW)(data({ stories: [v(2, true), v(15, true), v(16), v(20), v(30), v(40), v(50), v(70)] }))
  expect(d.stories.map((s) => (NOW - s.at) / DAY)).toEqual([2, 16, 20, 30, 40])
})
it('knows when a picture is too small to be the big one', () => {
  const at = (width: string) => readFeed(`<rss><item><title>A</title><link>https://a.example/1?at_medium=RSS&amp;at_campaign=rss</link><media:thumbnail ${width} url="https://i.example/p.jpg"/></item></rss>`, 'https://a.example', NOW)!.stories[0]
  expect(at('width="240"')).toMatchObject({ id: 'https://a.example/1', small: true })
  expect(at('').small).toBeUndefined()
})

it('changes sources by asking, and puts them back without losing stories', () => {
  const a = apps(), before = make(a, [step('add_source', { name: 'Bikes', address: 'r/bicycling' }), step('remove_source', { source: 'paper' })])
  const d = () => a.Newsfeed.store.get() as Data
  expect(d().sources.map((s) => [s.name, s.onlyLink, s.opens])).toEqual([['Channel', false, 'app'], ['Bikes', true, 'app']])
  expect(shown(d())).toHaveLength(0)
  a.Newsfeed.store.set((x: Data) => ({ ...x, stories: [story(0), ...x.stories] }))
  undo(a, before)
  expect(shown(d())).toHaveLength(4)
})
it('refuses what the screens would refuse', () => {
  const bad: [string, Record<string, unknown>, RegExp][] = [
    ['add_source', { name: 'Paper', address: 'https://z.example' }, /already is a source/],
    ['add_source', { name: 'Again', address: 'a.example' }, /already in your feed/],
    ['add_source', { name: 'Odd', address: 'nothing' }, /isn't a web address/],
    ['change_source', { source: 'Paper', address: 'r/news' }, /only be a link/],
    ['change_source', { source: 'Paper', most_a_day: 0 }, /from 1/],
    ['save_story', { story: 'nope', saved: true }, /no story/],
  ]
  for (const [name, details, why] of bad) expect(() => linesOf(apps(), [step(name, details)]), name).toThrow(why)
})
// TypeScript fails here when a setting is added and nobody says how to ask for it.
it('lets you ask for every setting there is', () => {
  const change = (details: Record<string, unknown>) => step('change_source', { source: 'Paper', ...details })
  const source: Record<Exclude<keyof Source, 'id'>, Step> = { name: change({ name: 'New' }), address: change({ address: 'https://n.example' }), onlyLink: change({ only_link: true }), opens: change({ opens_in: 'its own app' }), mostADay: change({ most_a_day: 7 }) }
  const settings: Record<keyof Settings, Step> = { pictures: step('set_look', { pictures: false }), shorts: step('set_look', { shorts: true }), hide: step('hide_words', { words: ['golf', 'Golf', ' '] }) }
  const yours: Record<Exclude<keyof Data, 'settings' | 'read' | 'stories' | 'checks'>, Step> = { sources: step('add_source', { name: 'X', address: 'x.example' }), saved: step('save_story', { story: story(1).id, saved: true }) }
  const d = data()
  for (const [k, s] of Object.entries(source)) expect(after(d, s).sources[0][k as keyof Source], k).not.toEqual(d.sources[0][k as keyof Source])
  for (const [k, s] of Object.entries(settings)) expect(after(d, s).settings[k as keyof Settings], k).not.toEqual(d.settings[k as keyof Settings])
  for (const [k, s] of Object.entries(yours)) expect(after(d, s)[k as keyof Data], k).not.toEqual(d[k as keyof Data])
  for (const s of [...Object.values(source), ...Object.values(settings), ...Object.values(yours)]) expect(linesOf(apps(), [s]), s.do).toHaveLength(1)
  expect(after(d, settings.hide).settings.hide).toEqual(['golf'])
})
it('answers from a copy that has no stories, as on the server', () => {
  const { stories: _s, checks: _c, read: _r, ...copy } = data({ saved: [story(9)] })
  expect(rules.find!.run(copy as Data, {})).toMatchObject({ found: 1, stories: [{ title: 'Story 9', saved: true }] })
  expect(rules.setup(copy as Data)).toMatchObject({ saved_stories: 1 })
  expect(untouched(emptyData())).toBe(true)
  expect(untouched(data())).toBe(false)
})

const answer = (status: number, text = '', headers: Record<string, string> = {}) => ({ status, text: async () => text, headers: new Headers(headers) })
beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
  store.set(() => data({ sources: [data().sources[0]], stories: [], checks: {} }))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
it('asks a site only for what is newer, and not too often', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(answer(200, RSS, { etag: '"1"' })).mockResolvedValue(answer(304))
  vi.stubGlobal('fetch', fetch)
  await refresh()
  await refresh()
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(store.get().stories).toHaveLength(2)
  await refresh(true)
  expect(fetch.mock.lastCall![1].headers).toMatchObject({ 'if-none-match': '"1"' })
  expect(store.get().stories).toHaveLength(2)
  expect(due(store.get(), NOW + 31 * 60_000)).toHaveLength(1)
})
it('keeps what it had without a connection, and says so', async () => {
  store.set((d) => ({ ...d, stories: [story(1)] }))
  const before = store.get()
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Network request failed')))
  await refresh()
  expect(store.get()).toBe(before)
  expect(getting.get()).toEqual({ busy: false, offline: true })
})
it('keeps old stories when one feed breaks, and says why', async () => {
  store.set((d) => ({ ...d, stories: [story(1)] }))
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(answer(404)))
  await refresh()
  expect(store.get().stories).toHaveLength(1)
  expect(store.get().checks['https://a.example'].problem).toMatch(/isn't there/)
  expect(getting.get().offline).toBe(false)
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(answer(200, '<html></html>')))
  await expect(look('https://a.example')).rejects.toThrow(/only be a link/)
})
it('does not save every story again when you open one', () => {
  store.set((d) => ({ ...d, stories: [story(1)] }))
  const { stories } = store.get()
  store.set(markRead(story(1).id))
  expect(store.get().stories).toBe(stories)
  expect(store.get().read).toEqual([story(1).id])
})
