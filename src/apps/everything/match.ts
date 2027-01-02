import { byName, setReach, type Data, type Friend } from './core'

// Who in Contacts is who on the map, and when their photo there is taken over. Nothing of the phone is in here.

export interface One { name: string; phones: string[]; photo: string | null }

/** The same person is often in Contacts twice. */
export function merged(found: { name: string; phones: string[]; photo: string | null }[]): One[] {
  const all = new Map<string, One>()
  for (const p of found) {
    const name = p.name.replace(/\s+/g, ' ').trim(), key = name.toLowerCase(), had = all.get(key)
    if (name) all.set(key, { name: had?.name ?? name, phones: [...(had?.phones ?? []), ...p.phones], photo: had?.photo ?? p.photo })
  }
  return [...all.values()].sort((a, b) => a.name.localeCompare(b.name))
}

/** The end of a number, so it doesn't matter whether the country is in front. Short ones say too little. */
const end = (phone: string) => { const n = phone.replace(/\D/g, ''); return n.length < 7 ? null : n.slice(-9) }
/** The contact that surely is this friend: the same name, or a number that only one contact has. */
export function contactOf(d: Data, f: Friend, all: One[]): One | undefined {
  const named = all.find((p) => byName(d, p.name)?.id === f.id)
  if (named) return named
  const mine = end(d.reach?.[f.id]?.phone ?? ''), same = mine ? all.filter((p) => p.phones.some((n) => end(n) === mine)) : []
  return same.length === 1 && !byName(d, same[0].name) ? same[0] : undefined
}
/** Who it could be when only a first name is the same. Never taken without asking. */
export function maybe(d: Data, f: Friend, all: One[]): One[] {
  const first = (name: string) => name.trim().toLowerCase().split(/\s+/)[0]
  return all.filter((p) => first(p.name) === first(f.name) && !byName(d, p.name))
}
/** Fills in the numbers that are missing. Gives the same data back when there are none. */
export const withNumbers = (d: Data, all: One[]): Data => d.friends.reduce((now, f) => {
  const phone = now.reach?.[f.id]?.phone ? undefined : contactOf(now, f, all)?.phones[0]
  return phone ? setReach(now, f.id, 'phone', phone) : now
}, d)

/** What is known about someone's photo in Contacts. */
export interface Lent { /** How it looked last time, in a few dots. Empty when it wasn't looked at yet. */ print: string; /** The photo on the map is that one. */ on: boolean }

/** The colors of a picture in 8 by 8 dots, which stay the same when it is only saved again. */
export function printOf(dots: ArrayLike<number>, w: number, h: number): string {
  const n = 8
  let text = ''
  for (let row = 0; row < n; row++) for (let col = 0; col < n; col++) {
    const sum = [0, 0, 0], x0 = Math.floor((col * w) / n), x1 = Math.floor(((col + 1) * w) / n), y0 = Math.floor((row * h) / n), y1 = Math.floor(((row + 1) * h) / n)
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) for (let k = 0; k < 3; k++) sum[k] += dots[(y * w + x) * 4 + k]
    for (const all of sum) text += Math.round(all / Math.max(1, (x1 - x0) * (y1 - y0))).toString(16).padStart(2, '0')
  }
  return text
}
/** Whether two prints are of the same picture. */
export function alike(a: string, b: string): boolean {
  if (!a || a.length !== b.length) return false
  let off = 0
  for (let i = 0; i < a.length; i += 2) off += Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16))
  return off / (a.length / 2) < 3
}

/** A photo you chose yourself stays. Nobody has to look at the one in Contacts then. */
export const keepsOwn = (had: Lent | undefined, face: boolean) => Boolean(had && !had.on && face)
/** What to do with the photo in Contacts. `now` is how the photo on the map looks, when nobody knows where it came from. */
export function decide(had: Lent | undefined, face: boolean, print: string, now?: string): { take: boolean; lent: Lent } {
  // From before this was kept: when they look the same, it came from Contacts.
  if (!had && face) return { take: false, lent: { print, on: alike(now ?? '', print) } }
  if (!had) return { take: true, lent: { print, on: true } }
  if (had.on && face) return alike(had.print, print) ? { take: false, lent: had } : { take: true, lent: { print, on: true } }
  // You chose another photo, or took it away. Only a new one in Contacts fills an empty place again.
  const take = !face && had.print !== '' && !alike(had.print, print)
  return { take, lent: { print, on: take } }
}
