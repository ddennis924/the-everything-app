import { groupNames, intoGroups, unusual } from './groups'
import { buildPlan, bucketAccounts, monthlySpending, type Plan } from './plan'
import { sortOut, type Sorted } from './sort'
import { summarize } from './spending'
import { predictIncome } from './tax'
import type { Data, SpendingSummary } from './types'

export interface Spending { sorted: Sorted[]; summary: SpendingSummary; names: Record<string, string> }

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

/** Your income, spending and goals worked out together. */
export function planOf({ profile, goals, accounts, settings }: Pick<Data, 'profile' | 'goals' | 'accounts' | 'settings'>, summary: SpendingSummary, today: string) {
  const income = predictIncome(profile)
  const spend = monthlySpending(summary)
  const plan = buildPlan({ goals, accounts, settings, spending: spend, today, takeHome: income.month.net, bonuses: income.bonuses, payrollSavings: income.payrollSavings })
  return { income, plan, spend, started: profile.jobs.length > 0 || profile.otherIncome > 0 }
}

/** The plan in one sentence, split around its amount. */
export function headline(plan: Plan): { good: boolean; amount: number; long: [string, string] } {
  if (plan.available < 0) return { good: false, amount: -plan.available, long: ['You spend', 'a month more than you bring home'] }
  if (!plan.goals.length) return { good: true, amount: plan.available, long: ['You have', 'a month to put toward goals'] }
  if (plan.leftover >= -0.5) return { good: true, amount: Math.max(0, plan.leftover), long: ['Your goals fit, with', 'a month to spare'] }
  if (plan.goals.every((g) => g.status === 'done' || g.status === 'on-track'))
    return { good: true, amount: -plan.leftover, long: ['Your goals all finish on time, but the first months are', 'tight'] }
  return { good: false, amount: -plan.leftover, long: ['You are', 'a month short of your goals'] }
}
