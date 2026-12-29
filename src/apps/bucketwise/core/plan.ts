import type { Account, Goal, Settings, SpendingSummary } from './types'

const HORIZON = 720

/** Months from one YYYY-MM to another. */
export function monthsBetween(from: string, to: string): number {
  const [y0, m0] = from.split('-').map(Number)
  const [y1, m1] = to.split('-').map(Number)
  return (y1 - y0) * 12 + (m1 - m0)
}

export function addMonths(from: string, count: number): string {
  const [y, m] = from.split('-').map(Number)
  const total = y * 12 + (m - 1) + count
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`
}

export const monthlyRate = (yearlyPct: number) => (1 + yearlyPct / 100) ** (1 / 12) - 1

/** The level monthly payment that turns `saved` into `target` after `months` payments. */
export function paymentNeeded(target: number, saved: number, months: number, rate: number): number {
  const n = Math.max(1, months)
  const growth = (1 + rate) ** n
  const gap = target - saved * growth
  if (gap <= 0) return 0
  return Math.abs(rate) < 1e-9 ? gap / n : (gap * rate) / (growth - 1)
}

/** The savings target in the money of the target date. */
export function futureTarget(goal: Goal, inflationPct: number, today: string): number {
  if (!goal.inflate) return goal.target
  return goal.target * (1 + inflationPct / 100) ** (Math.max(0, monthsBetween(today, goal.targetDate)) / 12)
}

export const newGoal = (id: string, today: string): Goal => ({
  id, name: '', kind: 'bucket', mode: 'target', target: 0, targetDate: addMonths(today.slice(0, 7), 12), monthlyAmount: 0, saved: 0,
  accountId: null, wholeAccount: false, returnPct: 0, inflate: false, payroll: false,
})
/** What changes with the kind. Only long-term money is invested, so only it grows. */
export const goalKind = (g: Goal, kind: Goal['kind']): Partial<Goal> => (kind === 'long' ? { kind, returnPct: g.returnPct || 5 } : { kind, returnPct: 0, inflate: false, payroll: false })
/** What still has to be filled in or put right before a goal can be saved. */
export function goalProblem(g: Goal, today: string, before?: Goal): string {
  if (!g.name.trim()) return 'Give the goal a name.'
  if (g.mode === 'monthly') return g.monthlyAmount > 0 ? '' : 'Enter how much to put away each month.'
  if (!(g.target > 0)) return 'Enter how much you need.'
  if (g.targetDate !== before?.targetDate && g.targetDate < today.slice(0, 7)) return 'Pick a month that has not passed.'
  return g.returnPct > 20 ? 'Enter a yearly return of 20% or less.' : ''
}

/** A short-term goal with an account of its own, such as a vacation. You will spend it, so the rest of the app looks past that account. */
export const isBucket = (g: Goal) => g.kind === 'bucket' && g.wholeAccount && g.accountId !== null
export const bucketAccounts = (goals: Goal[]): Set<string> => new Set(goals.filter(isBucket).map((g) => g.accountId!))
/** Its month has come: the money is yours to use, and it asks for nothing more. */
export const isOver = (g: Goal, today: string) => isBucket(g) && g.mode === 'target' && g.targetDate <= today.slice(0, 7)

export function savedFor(goal: Goal, accounts: Account[]): number {
  if (!goal.wholeAccount) return goal.saved
  return accounts.find((a) => a.id === goal.accountId)?.balance ?? goal.saved
}

/** What a normal month costs: your planned amount where you set one, otherwise the recent average. */
export function monthlySpending(s: SpendingSummary): number {
  return s.categories.reduce((sum, c) => sum + (c.planned ?? c.average), 0)
}

export type GoalStatus = 'done' | 'on-track' | 'late' | 'short'

export interface GoalPlan {
  goal: Goal
  saved: number
  target: number
  /** Needed each month from take-home pay to finish on time. */
  required: number
  /** What the first month can actually give it. */
  funded: number
  /** Coming straight from payroll each month. */
  fromPayroll: number
  status: GoalStatus
  /** When the money is projected to be there. Null = not within 60 years. */
  finish: string | null
}

export interface Plan {
  goals: GoalPlan[]
  required: number
  available: number
  /** Money with no job after every goal gets its share. Negative = short. */
  leftover: number
}

export interface PlanInput {
  goals: Goal[]
  accounts: Account[]
  settings: Settings
  takeHome: number
  spending: number
  bonuses: Record<number, number>
  payrollSavings: number
  /** YYYY-MM-DD. Contributions start the month after. */
  today: string
}

/**
 * Walks forward month by month. Goals are paid in priority order, each asking for whatever keeps it on
 * schedule, so money freed by a finished goal reaches the ones that were waiting behind it.
 */
export function buildPlan(input: PlanInput): Plan {
  const now = input.today.slice(0, 7)
  const available = input.takeHome - input.spending
  const payrollGoal = input.goals.find((g) => g.payroll)?.id
  const rows = input.goals.map((goal) => {
    const saved = savedFor(goal, input.accounts)
    return {
      goal,
      saved,
      balance: saved,
      target: futureTarget(goal, input.settings.inflationPct, now),
      due: monthsBetween(now, goal.targetDate),
      rate: monthlyRate(goal.returnPct),
      fromPayroll: goal.id === payrollGoal ? input.payrollSavings : 0,
      required: 0,
      funded: 0,
      finish: null as number | null,
    }
  })
  const reached = (r: (typeof rows)[number]) => r.goal.mode === 'target' && r.balance >= r.target - 0.5
  for (const r of rows) if (reached(r) || isOver(r.goal, input.today)) r.finish = 0

  for (let m = 1; m <= HORIZON; m++) {
    const open = rows.filter((r) => r.finish === null && r.goal.mode === 'target')
    if (m > 1 && open.length === 0) break
    let cash = Math.max(0, available)
    let bonus = input.bonuses[Number(addMonths(now, m).slice(5))] ?? 0
    for (const r of rows) {
      if (r.finish !== null) continue
      const need =
        r.goal.mode === 'monthly'
          ? r.goal.monthlyAmount
          : Math.max(0, paymentNeeded(r.target, r.balance, r.due - m + 1, r.rate) - r.fromPayroll)
      const given = Math.min(need, cash)
      cash -= given
      if (m === 1) {
        r.required = need
        r.funded = given
      }
      r.balance = r.balance * (1 + r.rate) + r.fromPayroll + given
    }
    if (input.settings.bonusToGoals) {
      for (const r of open) {
        const given = Math.min(bonus, Math.max(0, r.target - r.balance))
        r.balance += given
        bonus -= given
      }
    }
    for (const r of open) if (reached(r)) r.finish = m
  }

  const goals = rows.map((r): GoalPlan => {
    const paid = r.funded >= r.required - 0.5
    let status: GoalStatus
    if (r.goal.mode === 'monthly') status = paid ? 'on-track' : 'short'
    else if (r.finish === 0) status = 'done'
    else if (r.finish === null) status = 'short'
    else status = r.finish <= Math.max(1, r.due) ? 'on-track' : 'late'
    return {
      goal: r.goal, saved: r.saved, target: r.target, required: r.required, funded: r.funded,
      fromPayroll: r.fromPayroll, status, finish: r.finish === null ? null : addMonths(now, r.finish),
    }
  })
  const required = goals.reduce((sum, g) => sum + g.required, 0)
  return { goals, required, available, leftover: available - required }
}

/** Accounts whose goals claim more money than the account holds. */
export function overclaimed(goals: Goal[], accounts: Account[]) {
  return accounts.flatMap((account) => {
    const mine = goals.filter((g) => g.accountId === account.id)
    const claimed = mine.reduce((sum, g) => sum + savedFor(g, accounts), 0)
    return mine.length && claimed > account.balance + 0.5 ? [{ account, claimed }] : []
  })
}
