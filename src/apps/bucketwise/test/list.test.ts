import { expect, it } from 'vitest'
import { byDay, findPayments } from '../core/list'
import { monthOf } from '../core/sort'
import { exampleData } from '../example'
import { spendingOf } from '../core/work'
import { today } from '../../../kit/date'

const { sorted } = spendingOf(exampleData(), today())

it('keeps every payment of every account, and adds up each day like the calendar', () => {
  const days = byDay(sorted)
  expect(days.flatMap((d) => d.list)).toEqual(sorted)
  expect(new Set(days.map((d) => d.date)).size).toBe(days.length)
  expect(new Set(sorted.map((t) => t.accountId)).size).toBeGreaterThan(3)
  for (const d of days) expect(d.spent).toBeCloseTo(monthOf(sorted, d.date.slice(0, 7)).days[d.date]?.spent ?? 0)
})
it("finds a payment by its name, the bank's own text, its account, its day or its amount", () => {
  const find = (typed: string) => findPayments(sorted, typed, (t) => (t.accountId === 'card' ? 'Credit card ••7781 Café' : 'Checking'))
  expect(find(' ')).toBe(sorted)
  expect(new Set(find('tst noodle').map((t) => t.name))).toEqual(new Set(['Noodle House']))
  expect(find('$1,725').every((t) => t.name === 'Oakline Apartments')).toBe(true)
  expect(find('1,725.00').length).toBeGreaterThan(5)
  expect(find('7781 cafe').every((t) => t.accountId === 'card' || t.name.includes('7781'))).toBe(true)
  expect(find('nothing like this')).toEqual([])
})
