import type { Arrival } from '../../kit/app'
import { today } from '../../kit/date'
import { newId, plural } from '../../kit/text'

// Who is waiting for your reply, and since when. What someone wrote is never in here, because the app never gets it.

export interface Person {
  id: string
  name: string
  /** The messaging app, by name. */ app?: string
  /** Your own words about it. */ about?: string
  /** When the wait began, in milliseconds. */ since: number
  /** It came from a notification, not from you. */ arrived?: boolean
}
export interface Data {
  people: Person[]
  /** Names that are never added from a notification. */ never: string[]
  /** When the daily reminder comes, 0 to 23. Null is never. */ hour: number | null
  /** Messages in group chats count too. */ groups: boolean
  /** Claude sees the names. */ claude: boolean
  /** When the last notification was passed on, to show that it works. */ heard: number | null
}
export const emptyData = (): Data => ({ people: [], never: [], hour: 19, groups: false, claude: false, heard: null })

/** The messaging apps it knows: what iOS calls each one, and the link that opens it. */
export const APPS: { name: string; id: string; link: string }[] = [
  { name: 'Messages', id: 'com.apple.MobileSMS', link: 'sms:' },
  { name: 'WhatsApp', id: 'net.whatsapp.WhatsApp', link: 'whatsapp://' },
  { name: 'Instagram', id: 'com.burbn.instagram', link: 'instagram://' },
  { name: 'Messenger', id: 'com.facebook.Messenger', link: 'fb-messenger://' },
  { name: 'Telegram', id: 'ph.telegra.Telegraph', link: 'tg://' },
  { name: 'Signal', id: 'org.whispersystems.signal', link: 'sgnl://' },
  { name: 'Discord', id: 'com.hammerandchisel.discord', link: 'discord://' },
  { name: 'Slack', id: 'com.tinyspeck.chatlyio', link: 'slack://' },
  { name: 'WeChat', id: 'com.tencent.xin', link: 'weixin://' },
  { name: 'LINE', id: 'jp.naver.line', link: 'line://' },
  { name: 'Mail', id: 'com.apple.mobilemail', link: 'message://' },
  { name: 'Gmail', id: 'com.google.Gmail', link: 'googlegmail://' },
]
export const linkOf = (p: Person) => APPS.find((a) => a.name === p.app)?.link

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
const DAY = 86_400_000
/** Days on the calendar, so last night counts as one. */
export const daysWaiting = (p: { since: number }, now = Date.now()) => Math.max(0, Math.round((Date.parse(today(new Date(now))) - Date.parse(today(new Date(p.since)))) / DAY))
export const daysAgo = (days: number, now = Date.now()) => now - days * DAY
export const LATE = 3
/** Longest wait first. */
export const inOrder = (people: Person[]) => [...people].sort((a, b) => a.since - b.since)
export const waited = (days: number) => (days ? plural(days, 'day') : 'today')

/** The same, for choosing when a wait began. */
export const waitedSince = (days: number) => (days === 0 ? 'Today' : days === 1 ? 'Yesterday' : `${plural(days, 'day')} ago`)

export const newPerson = (): Person => ({ id: newId(), name: '', since: Date.now() })
export const savePerson = (p: Person) => (d: Data): Data => ({ ...d, people: d.people.some((x) => x.id === p.id) ? d.people.map((x) => (x.id === p.id ? p : x)) : [...d.people, p] })
export const replied = (id: string) => (d: Data): Data => ({ ...d, people: d.people.filter((p) => p.id !== id) })
/** Leaves this name out from now on, or lets it in again. */
export const setNever = (name: string, never: boolean) => (d: Data): Data => {
  const rest = d.never.filter((n) => !same(n, name))
  return never ? { ...d, never: [...rest, name.trim()], people: d.people.filter((p) => !same(p.name, name)) } : { ...d, never: rest }
}

const literal = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/**
 * What isn't a person waiting for you, as one pattern over "title, new line, details". iOS checks it too, before anything is kept.
 * Details hold the name of a group chat. Short numbers send codes. An app that uses its own name as the title is only counting messages.
 */
export const skip = (d: Data): string => [
  '^\\s*\\n',
  '^[\\d\\s-]{3,8}\\n',
  `^(${[...APPS.map((a) => a.name), ...d.never].map(literal).join('|')})\\s*\\n`,
  ...(d.groups ? [] : ['\\n\\s*\\S']),
].join('|')

/** Someone wrote. Only the first message starts the wait, so more of them change nothing. */
export const arrive = ({ title, details, source, at }: Arrival) => (d: Data): Data => {
  const heard = { ...d, heard: Math.max(at, d.heard ?? 0) }, name = title.replace(/\s+/g, ' ').trim(), group = details.replace(/\s+/g, ' ').trim()
  if (new RegExp(skip(d), 'i').test(`${name}\n${group}`)) return heard
  const app = APPS.find((a) => same(a.id, source) || same(a.name, source))?.name
  const full = (group ? `${name} in ${group}` : name).slice(0, 100)
  if (d.people.some((p) => same(p.name, full) && (!p.app || !app || p.app === app))) return heard
  return { ...heard, people: [...d.people, { id: newId(), name: full, ...(app && { app }), since: at, arrived: true }] }
}

/** The reminder in one line, with at most two names. */
export function reminder(people: Person[]): string {
  const [first, second, ...more] = inOrder(people).map((p) => p.name)
  if (!second) return `${first} is waiting for your reply.`
  return more.length ? `${first}, ${second} and ${more.length} more are waiting for your reply.` : `${first} and ${second} are waiting for your reply.`
}
export const clock = (hour: number) => `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}`
