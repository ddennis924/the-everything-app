import { longDay } from '../../../kit/date'
import { tidy, type Sorted } from './sort'

export interface Day { date: string; list: Sorted[]; /** What counted as spending on that day. */ spent: number }

/** Payments under the day they were made, in the order they came. Counts a day the way `monthOf` does. */
export function byDay(list: Sorted[]): Day[] {
  const days: Day[] = []
  for (const t of list) {
    if (days.at(-1)?.date !== t.date) days.push({ date: t.date, list: [], spent: 0 })
    const d = days.at(-1)!
    d.list.push(t)
    if (t.flow === 'out' && (!t.question || t.question === 'unsure')) d.spent += t.amount
  }
  return days
}

const plain = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')

/** Finds payments by any words in them: the name, the bank's own text, the place, the day, the amount, and what `more` adds, such as the account. */
export function findPayments(list: Sorted[], typed: string, more: (t: Sorted) => string): Sorted[] {
  const words = plain(typed).replace(/[$,]/g, ' ').split(/\s+/).filter(Boolean)
  if (!words.length) return list
  return list.filter((t) => {
    const text = plain([tidy(t.name), t.name, t.text, t.where, longDay(t.date), t.date, Math.abs(t.amount).toFixed(2), more(t)].join(' ').replace(/,/g, ' '))
    return words.every((w) => text.includes(w))
  })
}
