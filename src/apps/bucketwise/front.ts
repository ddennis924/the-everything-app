import type { Front } from '../../kit/app'
import { longMonth, today } from '../../kit/date'
import { dollars } from '../../kit/text'
import { monthOf } from './core/sort'
import type { Data } from './core/types'
import { spendingOf } from './core/work'
import { drinker, paint } from './pipeArt'

/** The tile in Everything: what you kept this month, with your first group next to it. */
export function front(d: Data, at: Date): Front {
  const day = today(at), { sorted, summary } = spendingOf(d, day), m = monthOf(sorted, day.slice(0, 7)), first = d.groups[0]
  const plan = first && summary.categories.find((c) => c.id === first.id)?.planned, used = plan ? Math.max(0, m.totals[first.id] ?? 0) / plan : null
  // The tile has the app's own color in light and dark, so the drawing stays the one for the day.
  const pictures = [{ svg: drinker(paint(false), first?.look ?? 'housing', 0.5, used !== null && used > 1.005 ? 'over' : 'thirsty', used, '-front') }]
  if (!sorted.length) return { line: 'See what each month costs', pictures }
  const waits = m.questions.length
  return {
    big: dollars(m.kept),
    line: `${m.kept < -0.5 ? '' : 'kept '}so far in ${longMonth(day.slice(0, 7), day)}${d.example ? ' (example)' : ''}`,
    ...(waits > 0 && { badge: `${waits} to sort` }),
    pictures,
  }
}
