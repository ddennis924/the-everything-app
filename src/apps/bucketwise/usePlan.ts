import { useMemo } from 'react'
import { useToday } from '../../kit/date'
import { useStore } from '../../kit/store'
import { buildPlan, monthlySpending, type Plan } from './core/plan'
import { predictIncome } from './core/tax'
import { useSpending } from './spending'
import { store } from './store'

/** Your income, spending and goals worked out together. */
export function usePlan() {
  const { profile, goals, accounts, settings } = useStore(store)
  const { summary } = useSpending()
  const today = useToday()
  return useMemo(() => {
    const income = predictIncome(profile)
    const spend = monthlySpending(summary)
    const plan = buildPlan({ goals, accounts, settings, spending: spend, today, takeHome: income.month.net, bonuses: income.bonuses, payrollSavings: income.payrollSavings })
    return { income, plan, spend, started: profile.jobs.length > 0 || profile.otherIncome > 0 }
  }, [profile, goals, accounts, settings, summary, today])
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
