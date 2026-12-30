import { newId } from '../../../kit/text'
import type { Feed } from './feed'
import { full, isReddit, isYouTube } from './feed'
import type { Check, Data, Settings, Source, Story } from './types'

export const DAY = 86_400_000
/** How long a story stays. Saved ones stay until you let them go. */
export const KEEP_DAYS = 14
/** A place that seldom posts keeps its newest few for longer, or a monthly channel would mostly look empty. */
export const KEEP_LONGER = { days: 60, newest: 4 }
export const isShort = (s: { link: string }) => s.link.includes('youtube.com/shorts/')
export const MOST_SOURCES = 60

/** Accepts what people type: ft.com/markets, @channel, r/name. Empty when it is no address. */
export function tidyAddress(text: string): string {
  const t = text.trim()
  if (/^@[\w.-]+$/.test(t)) return `https://www.youtube.com/${t}`
  if (/^\/?r\/\w+\/?$/i.test(t)) return `https://www.reddit.com/${t.replace(/^\/|\/$/g, '')}`
  return full(/^https?:\/\//i.test(t) ? t : `https://${t}`, '').replace(/^http:/i, 'https:').replace(/\/+$/, '')
}
export const newSource = (name: string, address: string): Source => ({ id: newId(), name, address, onlyLink: isReddit(address), opens: isReddit(address) || isYouTube(address) ? 'app' : 'here', mostADay: null })

/** What is wrong with a source, in words for you. Empty when nothing is. */
export function sourceProblem(d: Data, s: Source): string {
  if (!s.name.trim()) return 'Give it a name.'
  if (!s.address) return "That isn't a web address."
  const others = d.sources.filter((o) => o.id !== s.id)
  if (others.some((o) => o.name.toLowerCase() === s.name.trim().toLowerCase())) return `There already is a source called "${s.name.trim()}".`
  const same = others.find((o) => o.address.toLowerCase() === s.address.toLowerCase())
  if (same) return `That is already in your feed, as "${same.name}".`
  if (!s.onlyLink && isReddit(s.address)) return 'Reddit no longer shares its posts with other apps, so it can only be a link.'
  if (others.length >= MOST_SOURCES) return `There is room for ${MOST_SOURCES} sources. Remove one first.`
  return ''
}
export const saveSource = (s: Source) => (d: Data): Data => ({ ...d, sources: d.sources.some((o) => o.id === s.id) ? d.sources.map((o) => (o.id === s.id ? s : o)) : [...d.sources, s] })
export const removeSource = (id: string) => (d: Data): Data => ({ ...d, sources: d.sources.filter((s) => s.id !== id) })
export const setSettings = (change: Partial<Settings>) => (d: Data): Data => ({ ...d, settings: { ...d.settings, ...change } })
export const keepStory = (story: Story, keep: boolean) => (d: Data): Data => {
  const rest = d.saved.filter((s) => s.id !== story.id)
  return { ...d, saved: keep ? [story, ...rest] : rest }
}
export const markRead = (id: string) => (d: Data): Data => (d.read.includes(id) ? d : { ...d, read: [id, ...d.read] })

/** What came back for one address. `feed` is null when the site had nothing newer. */
export interface Got { address: string; check: Check; feed: Feed | null }
/** Puts new stories with the old ones, and drops what is too old or no longer yours. */
export function arrive(got: Got[], now: number) {
  return (d: Data): Data => {
    const mine = new Set(d.sources.filter((s) => !s.onlyLink).map((s) => s.address)), fresh = got.filter((g) => mine.has(g.address))
    const checks = Object.fromEntries(Object.entries({ ...d.checks, ...Object.fromEntries(fresh.map((g) => [g.address, g.check])) }).filter(([a]) => mine.has(a)))
    const known = new Map(d.stories.map((s) => [`${s.from} ${s.id}`, s]))
    for (const { address, feed } of fresh) for (const s of feed?.stories ?? []) {
      const key = `${address} ${s.id}`, old = known.get(key)
      // The first date stays, or a small correction would bring an old story back to the top.
      known.set(key, { ...s, from: address, at: old?.at ?? s.at })
    }
    const counts = new Map<string, number>()
    const stories = [...known.values()].filter((s) => mine.has(s.from)).sort((a, b) => b.at - a.at).filter((s) => {
      const n = isShort(s) ? KEEP_LONGER.newest : (counts.get(s.from) ?? 0)
      if (!isShort(s)) counts.set(s.from, n + 1)
      return s.at > now - (n < KEEP_LONGER.newest ? KEEP_LONGER.days : KEEP_DAYS) * DAY
    })
    const here = new Set([...stories, ...d.saved].map((s) => s.id))
    return { ...d, checks, stories, read: d.read.filter((id) => here.has(id)) }
  }
}

/** A few to begin with, until you say what you like. */
export const starters = (): Source[] =>
  [
    ['FT Top stories', 'https://www.ft.com/rss/home'],
    ['FT Technology', 'https://www.ft.com/technology'],
    ['Veritasium', 'https://www.youtube.com/channel/UCHnyfMqiRRG1u-2MsSQLbXA'],
    ['Kurzgesagt', 'https://www.youtube.com/channel/UCsXVk37bltHxD1rDPwtNM8Q'],
  ].map(([name, address], i) => ({ ...newSource(name, address), id: `start-${i}` }))
export const emptyData = (): Data => ({ sources: starters(), settings: { pictures: true, shorts: false, hide: [] }, saved: [], read: [], stories: [], checks: {} })
