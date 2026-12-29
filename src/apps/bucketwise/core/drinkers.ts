import type { Account, SpendingSummary } from './types'

/** One character at the pipe: a kind of spending, or all the smaller ones together. */
export interface Drinker {
  /** The line it stands for. `rest` is everything too small for a leak of its own. */
  id: string
  spent: number
  /** Null when nothing is planned, or when only part of `rest` is. */
  planned: number | null
  /** The lines inside it, biggest first. */
  lines: string[]
}

export const LEAKS = 5

/** The biggest kinds of spending in a month, biggest first, with the small ones sharing the last leak. */
export function drinkers(totals: Record<string, number>, categories: SpendingSummary['categories'], leaks = LEAKS): Drinker[] {
  const all = categories
    .map((c) => ({ id: c.id, spent: totals[c.id] ?? 0, planned: c.planned, lines: [c.id] }))
    .filter((c) => c.spent > 0.5)
    .sort((a, b) => b.spent - a.spent)
  if (all.length <= leaks) return all
  const small = all.slice(leaks - 1)
  const planned = small.every((c) => c.planned !== null) ? small.reduce((n, c) => n + c.planned!, 0) : null
  return [...all.slice(0, leaks - 1), { id: 'rest', spent: small.reduce((n, c) => n + c.spent, 0), planned, lines: small.map((c) => c.id) }]
}

/** Everything in your accounts, less what you owe on cards. Long loans, like a mortgage, are left out. */
export const netSavings = (accounts: Pick<Account, 'type' | 'balance'>[]) =>
  accounts.reduce((n, a) => n + (a.type === 'loan' ? 0 : a.type === 'credit' ? -a.balance : a.balance), 0)
