import type { Arrival } from '../../kit/app'
import { today } from '../../kit/date'

// How close someone is, worked out from when you were in touch. Nothing here knows what was said.
// Every day in touch adds warmth, and warmth halves again and again with time. How fast depends on what is normal
// for the two of you: a friend you see every month doesn't drift off in two quiet weeks.

export type Kind = 'seen' | 'call' | 'text'
export type From = 'hand' | 'notice' | 'calendar' | 'chats'
/** One day in touch, in one way. */
export interface Contact { day: string; kind: Kind; from: From; /** Who reached out. */ by?: 'me' | 'them' | 'both'; /** Taken back. It stays, so a calendar can't bring it in again. */ off?: true }
export interface Friend {
  id: number
  name: string
  /** Other names they go by, in chats or a calendar. */ also: string[]
  color: number
  /** Which way from you, in radians. */ angle: number
  /** Warmth from where you put them, on the day you did. */ base: number
  placed: string
  /** Nobody said how close they are, so what happened before decides it. */ guess?: true
  contacts: Contact[]
}
/** Someone who got in touch and isn't on the map. */
export interface Stranger { name: string; source: string; hits: { day: string; kind: Kind }[] }

/** Where a friend can be written to. */
export interface Reach { phone?: string; messenger?: string }

/** Everything the app remembers. */
export interface Data {
  /** By the friend's id. Stays on the phone. */ reach: Record<string, Reach>
  friends: Friend[]
  next: number
  /** The last day you answered for. */ asked: string
  /** You have seen the daily question once. */ seen: boolean
  /** When to ask who you talked to, 0 to 23. Null for never. */ hour: number | null
  strangers: Stranger[]
  /** Names to leave out from now on. */ ignored: string[]
  /** The private address of a calendar. Stays on the phone. */ link: string
  /** When the calendar was last read, in milliseconds. */ read: number
  /** The last thing a notification passed on. */ heard: { day: string; source: string } | null
  /** When someone who drifts away was last pointed out and dealt with, by the friend's id. */ spared: Record<string, string>
}
export const empty: Data = { spared: {}, reach: {}, friends: [], next: 1, asked: '', seen: false, hour: 9, strangers: [], ignored: [], link: '', read: 0, heard: null }

export const WEIGHT: Record<Kind, number> = { seen: 1, call: 0.5, text: 0.2 }
/** A text that went both ways says more than one that got no answer. */
const weigh = (c: Contact) => (c.kind === 'text' && c.by === 'both' ? 0.35 : WEIGHT[c.kind])
/** The warmth at which someone is halfway. */
export const HALF = 3
/** Where someone starts when nobody said how close they are. */
const START = 0.25

const DAY = 86400000
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DAY)
export const dayBefore = (day: string, n: number) => new Date(Date.parse(day) - n * DAY).toISOString().slice(0, 10)
export const real = (f: Friend) => f.contacts.filter((c) => !c.off)

/** The usual number of days between two times in touch. Null until there is enough to tell. */
export function rhythm(f: Friend): number | null {
  const days = [...new Set(real(f).map((c) => c.day))].sort().slice(-24)
  if (days.length < 4) return null
  const gaps = days.slice(1).map((d, i) => daysBetween(days[i], d)).sort((a, b) => a - b)
  return gaps[gaps.length >> 1]
}
/** In how many quiet days warmth halves. */
export const halfLife = (f: Friend) => Math.min(120, 20 + 1.5 * (rhythm(f) ?? 14))

const contactWarmth = (f: Friend, day: string, half: number) => {
  const best = new Map<string, number>()
  for (const c of real(f)) if (c.day <= day) best.set(c.day, Math.max(best.get(c.day) ?? 0, weigh(c)))
  return [...best].reduce((sum, [d, w]) => sum + w * 2 ** (-daysBetween(d, day) / half), 0)
}
export function warmth(f: Friend, day = today()) {
  const half = halfLife(f)
  return Math.max(0, f.base * 2 ** (-Math.max(0, daysBetween(f.placed, day)) / half) + contactWarmth(f, day, half))
}
/** 0 is gone, 1 is as close as it gets. */
export const closeOf = (warm: number) => warm / (warm + HALF)
export function warmOf(close: number) {
  'worklet'
  return (HALF * close) / (1 - close)
}
export const closeness = (f: Friend, day = today()) => closeOf(warmth(f, day))

export const lastTime = (f: Friend) => real(f).reduce<Contact | null>((a, c) => (!a || c.day >= a.day ? c : a), null)
const MONTH = 30
/** For how many days it has been quiet. Saying how close someone is counts as thinking of them, so it starts again then. */
export function quietDays(f: Friend, day = today()) {
  const last = lastTime(f)?.day ?? ''
  return Math.max(0, daysBetween(last > f.placed ? last : f.placed, day))
}
/** How many quiet days are still normal: twice as long as usual, and a month while nobody knows what is usual. */
export function patience(f: Friend) {
  const usual = rhythm(f)
  return usual === null ? MONTH : Math.max(7, usual * 2)
}
/** Which way it went in the last month. Only someone who is quiet for longer than usual drifts away. */
export function trend(f: Friend, day = today()): 'closer' | 'apart' | 'steady' {
  const moved = closeness(f, day) - closeness(f, dayBefore(day, MONTH))
  return moved > 0.04 ? 'closer' : moved < -0.03 && quietDays(f, day) >= patience(f) ? 'apart' : 'steady'
}
/** The one friend to point out today: of all who drift away, the one who was closest. One a day, and nobody twice in a month. */
export function nudgeFor(d: Data, day = today()): Friend | null {
  const put = d.spared ?? {}, was = (f: Friend) => closeness(f, dayBefore(day, MONTH))
  if (Object.values(put).includes(day)) return null
  return d.friends.filter((f) => trend(f, day) === 'apart' && !(put[f.id] && daysBetween(put[f.id], day) < MONTH)).sort((a, b) => was(b) - was(a))[0] ?? null
}
/** Doesn't point them out again for a month. */
export const spare = (d: Data, id: number, day = today()): Data => ({ ...d, spared: { ...d.spared, [id]: day } })

/** Which day to ask about: always the day before, so there is one question a day. */
export const dayToAsk = (day: string) => dayBefore(day, 1)
/** The last hour it may ask at. It used to ask about the day itself in the evening, so an evening hour from then counts as nine in the morning. */
export const LATEST = 16
export const askAt = (d: Data) => (d.hour === null ? null : d.hour > LATEST ? 9 : d.hour)
export const isDue = (d: Data, day: string) => d.hour !== null && d.friends.length > 0 && d.asked < day

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
const keep = (d: Data, id: number, change: (f: Friend) => Friend): Data => ({ ...d, friends: d.friends.map((f) => (f.id === id ? change(f) : f)) })
export const byName = (d: Data, name: string) => d.friends.find((f) => [f.name, ...f.also].some((n) => same(n, name)))

/** What to write under everyone: a first name, with a letter more when two friends share it. */
export function shortNames(friends: Friend[]): Map<number, string> {
  const parts = friends.map((f) => { const all = f.name.split(' ').filter(Boolean); return { id: f.id, name: f.name, first: all[0] ?? f.name, more: all.length > 1 ? `${all[0]} ${all[all.length - 1].charAt(0)}.` : f.name } })
  const only = (said: string, by: (p: (typeof parts)[number]) => string) => parts.filter((p) => same(by(p), said)).length === 1
  // "Dr." alone says nothing.
  return new Map(parts.map((p) => [p.id, p.first.endsWith('.') ? p.name : only(p.first, (x) => x.first) ? p.first : only(p.more, (x) => x.more) ? p.more : p.name]))
}

/** The middle of the widest gap between friends, for someone who has no place yet. */
export function freeAngle(friends: Pick<Friend, 'angle'>[]): number {
  if (!friends.length) return -Math.PI / 3
  const turn = 2 * Math.PI, all = friends.map((f) => ((f.angle % turn) + turn) % turn).sort((a, b) => a - b)
  let best = 0, at = 0
  all.forEach((a, i) => {
    const gap = (all[i + 1] ?? all[0] + turn) - a
    if (gap > best) { best = gap; at = a + gap / 2 }
  })
  return at
}

export function addFriend(d: Data, name: string, close?: number, angle = freeAngle(d.friends), day = today()): Data {
  const friend: Friend = { id: d.next, name: name.trim(), also: [], color: d.next - 1, angle, base: warmOf(close ?? START), placed: day, contacts: [], ...(close === undefined && { guess: true as const }) }
  const out = { ...d, next: d.next + 1, friends: [...d.friends, friend] }
  const waiting = d.strangers.find((s) => same(s.name, name))
  return waiting ? isFriend(out, waiting.name, friend.id) : out
}
/** Someone from Contacts. Who is on the map already stays where they are, and only gets a number they didn't have. */
export function bring(d: Data, { name, phone }: { name: string; phone?: string }, close?: number, day = today()): Data {
  const known = byName(d, name), now = known ? d : addFriend(d, name, close, undefined, day), id = known?.id ?? d.next
  return phone && !now.reach?.[id]?.phone ? setReach(now, id, 'phone', phone) : now
}
/** One name or several, with commas between them. */
export const namesIn = (text: string) => text.split(/[,\n]/).map((n) => n.trim().slice(0, 40)).filter((n, i, all) => n && all.findIndex((x) => same(x, n)) === i)
/** Made-up friends, to show the daily question before there are real ones. Never saved. */
export function example(day: string): Data {
  const people: [string, number, number][] = [['Sam', 0.75, 0.35], ['Alex', 0.5, 2.7], ['Robin', 0.3, -0.5], ['Kim', 0.55, 3.7]]
  const d = people.reduce((all, [name, close, angle]) => addFriend(all, name, close, angle, day), { ...empty, next: 9001 })
  return log(d, 9001, { day, kind: 'text', from: 'hand' })
}
/** Puts someone where you feel they are. What happened before still counts, so only the difference is kept. */
export const place = (d: Data, id: number, close: number, angle?: number, day = today()): Data =>
  keep(d, id, ({ guess: _, ...f }) => ({ ...f, angle: angle ?? f.angle, placed: day, base: warmOf(Math.min(0.95, Math.max(0, close))) - contactWarmth(f, day, halfLife(f)) }))

export const log = (d: Data, id: number, contact: Contact): Data => keep(d, id, (f) => {
  const at = f.contacts.findIndex((c) => c.day === contact.day && c.kind === contact.kind)
  if (at < 0) {
    const now = { ...f, contacts: [...f.contacts, contact] }
    // You said how close they are after this happened, so you already knew. It counts for what is normal, not twice.
    if (contact.from === 'hand' || f.guess || contact.day >= f.placed) return now
    return { ...now, base: f.base + contactWarmth(f, f.placed, halfLife(f)) - contactWarmth(now, f.placed, halfLife(now)) }
  }
  const had = f.contacts[at]
  // Only you can bring back what you took back.
  if (had.off && contact.from !== 'hand') return f
  const by = had.by && contact.by && had.by !== contact.by ? 'both' : (had.by ?? contact.by)
  const { off: _, ...on } = had
  return { ...f, contacts: f.contacts.map((c, i) => (i === at ? { ...on, ...(by && { by }) } : c)) }
})
/** When you both wrote, only your half goes. Theirs did come in. */
const without = (c: Contact): Contact => (c.by === 'both' ? { ...c, by: 'them' } : { ...c, off: true })
export const unlog = (d: Data, id: number, day: string, kind: Kind): Data => keep(d, id, (f) => ({ ...f, contacts: f.contacts.map((c) => (c.day === day && c.kind === kind ? without(c) : c)) }))
export const takeBack = (d: Data, id: number): Data => keep(d, id, (f) => {
  const last = lastTime(f)
  return last ? { ...f, contacts: f.contacts.map((c) => (c === last ? without(c) : c)) } : f
})

/** A number or a Messenger name as people paste it. Empty takes it away. */
export function setReach(d: Data, id: number, how: keyof Reach, value: string): Data {
  const clean = how === 'phone' ? value.replace(/[^\d+]/g, '') : value.trim().replace(/^(https?:\/\/)?(www\.)?(m\.me|messenger\.com\/t|facebook\.com)\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '')
  return { ...d, reach: { ...d.reach, [id]: { ...d.reach?.[id], [how]: clean || undefined } } }
}
/** Opens the chat with someone. */
export const linkTo = (r: Reach | undefined, how: keyof Reach) => (!r?.[how] ? null : how === 'phone' ? `sms:${r.phone}` : `https://m.me/${encodeURIComponent(r.messenger!)}`)
export const rename = (d: Data, id: number, name: string): Data => keep(d, id, (f) => ({ ...f, name: name.trim() }))
/** Their number goes, too. */
export function remove(d: Data, id: number): Data {
  const { [id]: _, ...reach } = d.reach ?? {}, { [id]: gone, ...spared } = d.spared ?? {}
  return { ...d, reach, spared, friends: d.friends.filter((f) => f.id !== id) }
}

/** A name from a chat belongs to someone on the map. What waited under it counts for them. */
export function isFriend(d: Data, name: string, id: number): Data {
  const waiting = d.strangers.find((s) => same(s.name, name))
  const named = keep({ ...d, strangers: d.strangers.filter((s) => s !== waiting) }, id, (f) => ([f.name, ...f.also].some((n) => same(n, name)) ? f : { ...f, also: [...f.also, name.trim()] }))
  return (waiting?.hits ?? []).reduce((all, h) => log(all, id, { ...h, from: 'notice', ...(h.kind === 'text' && { by: 'them' as const }) }), named)
}
export const ignore = (d: Data, name: string): Data => ({ ...d, strangers: d.strangers.filter((s) => !same(s.name, name)), ignored: d.ignored.some((n) => same(n, name)) ? d.ignored : [...d.ignored, name.trim()] })

// From outside

const plain = (name: string) => name.replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, '').replace(/\s*\(\d+[^)]*\)\s*$/, '').replace(/\s+/g, ' ').trim()
const escaped = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** For iOS, which drops these before anything is kept: bare numbers, such as codes from a bank, and names you ignore. */
export const skip = (d: Data) => `^(?:[\\d\\s+()-]*${d.ignored.map((n) => `|${escaped(n)}`).join('')})\\n`

/** Whose name is in a line such as "Dinner with Sam". A first name counts only when one friend has it. */
export function namedIn(friends: Friend[], text: string): Friend[] {
  const has = (n: string) => new RegExp(`(?<![\\p{L}\\p{N}])${escaped(n)}(?![\\p{L}\\p{N}])`, 'iu').test(text)
  const first = (f: Friend) => f.name.split(' ')[0].toLowerCase()
  return friends.filter((f) => [f.name, ...f.also].some(has) || (has(first(f)) && friends.filter((x) => first(x) === first(f)).length === 1))
}

/** What a notification passed on: who, and through which app. An unknown name becomes a question, never a guess. */
export function arrive(d: Data, { title, details, source, at }: Arrival): Data {
  const name = plain(title), day = today(new Date(at))
  if (!name || d.ignored.some((n) => same(n, name))) return d
  const heard = { day, source: source || 'a notification' }
  if (/calendar/i.test(source)) return namedIn(d.friends, title).reduce<Data>((all, f) => log(all, f.id, { day, kind: 'seen', from: 'calendar' }), { ...d, heard })
  const kind: Kind = /phone|facetime|\bcall\b/i.test(`${source} ${details}`) ? 'call' : 'text'
  const friend = byName(d, name)
  if (friend) return log({ ...d, heard }, friend.id, { day, kind, from: 'notice', ...(kind === 'text' && { by: 'them' as const }) })
  const known = d.strangers.find((s) => same(s.name, name)), hit = { day, kind }
  if (known?.hits.some((h) => h.day === day && h.kind === kind)) return { ...d, heard }
  const now: Stranger = { name, source: source || known?.source || '', hits: [...(known?.hits ?? []), hit].slice(-60) }
  return { ...d, heard, strangers: [now, ...d.strangers.filter((s) => s !== known)].slice(0, 40) }
}

/** Counts past plans with a friend's name in them. */
export function fromCalendar(d: Data, plans: { day: string; text: string }[], now = today()): Data {
  return plans.filter((p) => p.day <= now).reduce((all, p) => namedIn(all.friends, p.text).reduce((x, f) => log(x, f.id, { day: p.day, kind: 'seen', from: 'calendar' }), all), d)
}
