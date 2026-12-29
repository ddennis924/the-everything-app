import { useMemo } from 'react'
import { useToday } from '../../kit/date'
import { useStore } from '../../kit/store'
import { buildPlan, monthlySpending, type Plan } from './core/plan'
import { predictIncome } from './core/tax'
import { useSpending } from './spending'
import { store } from './store'

/** Your income, spending and goals worked out together. The two numbers try a change without saving it. */
export function usePlan(payChange = 0, spendChange = 0) {
  const { profile, goals, accounts, settings } = useStore(store)
  const spending = useSpending()
  const today = useToday()
  return useMemo(() => {
    const factor = 1 + payChange / 100
    const income = predictIncome({ ...profile, jobs: profile.jobs.map((j) => ({ ...j, amount: Math.max(0, j.amount * factor) })) })
    const spend = Math.max(0, monthlySpending(spending) + spendChange)
    const plan = buildPlan({ goals, accounts, settings, spending: spend, today, takeHome: income.month.net, bonuses: income.bonuses, payrollSavings: income.payrollSavings })
    return { income, plan, spend, started: profile.jobs.length > 0 || profile.otherIncome > 0 }
  }, [profile, goals, accounts, settings, spending, today, payChange, spendChange])
}

/** The plan in one sentence, split around its amount, and again in a few words. */
export function headline(plan: Plan): { good: boolean; amount: number; long: [string, string]; short: string } {
  if (plan.available < 0) return { good: false, amount: -plan.available, long: ['You spend ', ' a month more than you bring home'], short: ' a month over your pay' }
  if (!plan.goals.length) return { good: true, amount: plan.available, long: ['You have ', ' a month to put toward goals'], short: ' a month for goals' }
  if (plan.leftover >= -0.5) return { good: true, amount: Math.max(0, plan.leftover), long: ['Your goals fit, with ', ' a month to spare'], short: ' a month to spare' }
  if (plan.goals.every((g) => g.status === 'done' || g.status === 'on-track'))
    return { good: true, amount: -plan.leftover, long: ['Your goals all finish on time, but the first months are ', ' tight'], short: ' tight at first' }
  return { good: false, amount: -plan.leftover, long: ['You are ', ' a month short of your goals'], short: ' a month short' }
}
