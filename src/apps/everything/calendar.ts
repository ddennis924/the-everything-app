import { today } from '../../kit/date'
import { dayBefore, daysBetween } from './core'

// Reads a calendar's private address, the kind Google and iCloud give you. Only the days and titles of past plans are used.

export interface Plan { day: string; text: string }
/** How far back it looks. */
const BACK = 120
const WEEK = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']

const words = (s: string) => s.replace(/\\[nN]/g, ' ').replace(/\\([,;\\])/g, '$1').trim()
/** 20270105, 20270105T190000 or 20270105T190000Z. The last is in world time, so it becomes the day it is here. */
function dayOf(v: string): string | null {
  const m = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z)?)?/.exec(v)
  if (!m) return null
  return m[7] ? today(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]))) : `${m[1]}-${m[2]}-${m[3]}`
}

/** The days a plan falls on, from `from` to `to`. Knows plans that repeat by day, week, month or year. */
function daysOf(start: string, rule: string, from: string, to: string): string[] {
  if (!rule) return start >= from && start <= to ? [start] : []
  const r = Object.fromEntries(rule.split(';').map((p) => p.split('='))) as Record<string, string | undefined>
  const every = Math.max(1, Number(r.INTERVAL) || 1), until = (r.UNTIL && dayOf(r.UNTIL)) || to, end = until < to ? until : to, most = Number(r.COUNT) || Infinity
  const out: string[] = [], on = r.BYDAY?.split(',').map((d) => WEEK.indexOf(d.slice(-2))) ?? [new Date(start).getUTCDay()]
  const first = new Date(start), sunday = dayBefore(start, first.getUTCDay())
  let count = 0
  for (let day = start, i = 0; day <= end && i < 8000 && count < most; i++, day = dayBefore(day, -1)) {
    const d = new Date(day), months = (d.getUTCFullYear() - first.getUTCFullYear()) * 12 + d.getUTCMonth() - first.getUTCMonth()
    const nth = r.BYDAY && /^-?\d/.test(r.BYDAY) ? Number.parseInt(r.BYDAY, 10) : null
    const left = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate() - d.getUTCDate()
    const inMonth = nth === null ? d.getUTCDate() === first.getUTCDate() : on.includes(d.getUTCDay()) && (nth > 0 ? Math.ceil(d.getUTCDate() / 7) === nth : Math.floor(left / 7) + 1 === -nth)
    const fits = r.FREQ === 'DAILY' ? i % every === 0 && (!r.BYDAY || on.includes(d.getUTCDay()))
      : r.FREQ === 'WEEKLY' ? on.includes(d.getUTCDay()) && Math.floor(daysBetween(sunday, day) / 7) % every === 0
      : r.FREQ === 'MONTHLY' ? inMonth && months % every === 0
      : r.FREQ === 'YEARLY' ? months % (12 * every) === 0 && d.getUTCDate() === first.getUTCDate()
      : i === 0
    if (!fits) continue
    count++
    if (day >= from) out.push(day)
  }
  return out
}

export function plansIn(text: string, now = today()): Plan[] {
  const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/), from = dayBefore(now, BACK)
  const events: { id: string; start: string; rule: string; text: string; off: boolean; not: string[]; instead: string }[] = []
  let e: (typeof events)[number] | null = null
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') { e = { id: '', start: '', rule: '', text: '', off: false, not: [], instead: '' }; continue }
    if (!e) continue
    if (line === 'END:VEVENT') { events.push(e); e = null; continue }
    const m = /^([A-Z-]+)((?:;[^=:;]+=(?:"[^"]*"|[^:;]*))*):(.*)$/.exec(line)
    if (!m) continue
    const [, name, more, value] = m
    if (name === 'UID') e.id = value
    else if (name === 'DTSTART') e.start = dayOf(value) ?? ''
    else if (name === 'RRULE') e.rule = value
    else if (name === 'SUMMARY') e.text = `${words(value)}\n${e.text}`
    else if (name === 'STATUS') e.off = value === 'CANCELLED'
    else if (name === 'EXDATE') e.not.push(...value.split(',').map((v) => dayOf(v) ?? ''))
    else if (name === 'RECURRENCE-ID') e.instead = dayOf(value) ?? ''
    else if (name === 'ATTENDEE' && !/PARTSTAT=DECLINED/.test(more)) e.text += `\n${/;CN="?([^";]+)/.exec(more)?.[1] ?? ''}`
  }
  const moved = new Set(events.filter((x) => x.instead).map((x) => `${x.id} ${x.instead}`))
  return events.filter((x) => x.start && !x.off).flatMap((x) => daysOf(x.start, x.rule, from, now)
    .filter((day) => !x.not.includes(day) && (x.instead !== '' || !moved.has(`${x.id} ${day}`)))
    .map((day) => ({ day, text: x.text.trim() })))
}

/** Throws in plain words when it can't be read. */
export async function readCalendar(link: string): Promise<Plan[]> {
  const url = link.trim().replace(/^webcals?:/i, 'https:')
  if (!/^https:\/\//i.test(url)) throw new Error('That is not a calendar address. It starts with https or webcal.')
  const r = await fetch(url).catch(() => null)
  if (!r) throw new Error('The calendar could not be reached.')
  const text = r.ok ? await r.text() : ''
  if (!text.includes('BEGIN:VCALENDAR')) throw new Error('There is no calendar at that address.')
  return plansIn(text)
}
