import { useToday } from '../../kit/date'
import { useStore } from '../../kit/store'
import { lineNames, sortOut, type Sorted } from './core/sort'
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
const names = remember(lineNames)
const sorted = remember(sortOut)
const summary = remember(summarize)
const together = remember((s: Sorted[], sum: SpendingSummary, n: Record<string, string>): Spending => ({ sorted: s, summary: sum, names: n }))

export function spendingOf(d: Data, today: string): Spending {
  const n = names(d.lines)
  const s = sorted(d.transactions, d.accounts, d.rules, today)
  return together(s, summary(s, d.budgets, d.settings.spendingMonths, today, n), n)
}

/** Your transactions with what each one means, and what a normal month costs. */
export const useSpending = (): Spending => spendingOf(useStore(store), useToday())
