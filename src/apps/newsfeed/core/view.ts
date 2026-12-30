import { today } from '../../../kit/date'
import { isShort } from './changes'
import type { Data, Story } from './types'

/** Whole words only, so hiding "AI" doesn't hide "rain". */
const has = (text: string, word: string) => {
  const t = text.toLowerCase(), w = word.trim().toLowerCase(), letter = /[\p{L}\p{N}]/u
  for (let i = w ? t.indexOf(w) : -1; i >= 0; i = t.indexOf(w, i + 1)) if (!letter.test(t[i - 1] ?? '') && !letter.test(t[i + w.length] ?? '')) return true
  return false
}

export interface Shown extends Story { source: string; opens: 'here' | 'app'; isRead: boolean; isSaved: boolean }
/** What you see, newest first. `only` is one source, or "saved". */
export function shown(d: Data, only?: string): Shown[] {
  const saved = new Set(d.saved.map((s) => s.id)), read = new Set(d.read), by = new Map(d.sources.map((s) => [s.address, s]))
  const dress = (s: Story): Shown => ({ ...s, source: by.get(s.from)?.name ?? s.from.replace(/^https?:\/\/(www\.)?/, '').replace(/\/.*/, ''), opens: by.get(s.from)?.opens ?? 'here', isRead: read.has(s.id), isSaved: saved.has(s.id) })
  if (only === 'saved') return d.saved.map(dress)
  const seen = new Set<string>(), counts = new Map<string, number>()
  return d.stories.filter((s) => {
    const from = by.get(s.from)
    if (!from || from.onlyLink || (only && from.id !== only)) return false
    if (!d.settings.shorts && isShort(s)) return false
    if (d.settings.hide.some((w) => has(`${s.title} ${s.text}`, w))) return false
    if (seen.has(s.id)) return false
    // One source by itself shows all it has.
    const key = `${s.from} ${today(new Date(s.at))}`, n = counts.get(key) ?? 0
    if (!only && from.mostADay !== null && n >= from.mostADay) return false
    counts.set(key, n + 1)
    seen.add(s.id)
    return true
  }).map(dress)
}

/** 5 min, 3 hr, and after that the time of day. The day itself is in the heading above. */
export function ago(at: number, now: number): string {
  const min = Math.floor((now - at) / 60_000)
  if (min < 1) return 'now'
  if (min < 60) return `${min} min`
  if (min < 12 * 60) return `${Math.floor(min / 60)} hr`
  return clock(at)
}
export function clock(at: number): string {
  const t = new Date(at), h = t.getHours()
  return `${h % 12 || 12}:${String(t.getMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}
