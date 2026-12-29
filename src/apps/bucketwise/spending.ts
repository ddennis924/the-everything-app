import { useToday } from '../../kit/date'
import { useStore } from '../../kit/store'
import { groupNames, intoGroups, unusual } from './core/groups'
import { bucketAccounts } from './core/plan'
import { sortOut, type Sorted } from './core/sort'
import { summarize } from './core/spending'
import type { Data, SpendingSummary } from './core/types'
import { store } from './store'

interface Spending { sorted: Sorted[]; summary: SpendingSummary; names: Record<string, string> }

/** Several screens ask for the same thing, so the last answer is kept until something it used changes. */
function remember<A extends unknown[], R>(work: (...args: A) => R) {
  let last: { args: A; result: R } | null = null
  return (...args: A): R => {
    if (!last?.args.every((a, i) => a === args[i])) last = { args, result: work(...args) }
    return last!.result
  }
}
const names = remember(groupNames)
const meant = remember(sortOut)
const grouped = remember(intoGroups)
const summary = remember(summarize)
const buckets = remember(bucketAccounts)
const odd = remember(unusual)
const together = remember((s: Sorted[], sum: SpendingSummary, n: Record<string, string>): Spending => ({ sorted: s, summary: sum, names: n }))

export function spendingOf(d: Data, today: string): Spending {
  const n = names(d.groups)
  const s = grouped(meant(d.transactions, d.accounts, d.rules, today, buckets(d.goals)), d.groups)
  return together(s, summary(s, d.budgets, d.settings.spendingMonths, today, n, odd(s)), n)
}

/** Your transactions with what each one means, and what a normal month costs. */
export const useSpending = (): Spending => spendingOf(useStore(store), useToday())
