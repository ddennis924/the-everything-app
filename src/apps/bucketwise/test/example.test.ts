import { afterEach, expect, it, vi } from 'vitest'
import { bucketAccounts } from '../core/plan'
import { monthOf, sortOut } from '../core/sort'
import { exampleData } from '../example'

afterEach(() => void vi.useRealTimers())
it('leaves the same payments to sort on every day of a month', () => {
  for (const day of ['2027-01-01', '2027-01-02', '2027-01-06', '2027-02-15', '2026-12-31']) {
    vi.useFakeTimers({ now: new Date(`${day}T12:00:00`) })
    const d = exampleData()
    expect(monthOf(sortOut(d.transactions, d.accounts, d.rules, day, bucketAccounts(d.goals)), day.slice(0, 7)).questions.map((t) => t.name), day).toEqual(['SQ *BLUE DOOR 0418', 'ZELLE PAYMENT TO SAM', 'ZELLE PAYMENT FROM ALEX'])
  }
})
