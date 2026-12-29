import { describe, expect, it } from 'vitest'
import { addMonths, buildPlan, monthsBetween, overclaimed, paymentNeeded, type PlanInput } from '../core/plan'
import type { Account, Goal } from '../core/types'

const goal = (g: Partial<Goal>): Goal => ({
  id: g.name ?? 'g', name: 'g', kind: 'bucket', mode: 'target', target: 1200, targetDate: '2027-12', monthlyAmount: 0, saved: 0,
  accountId: null, wholeAccount: false, returnPct: 0, inflate: false, payroll: false, ...g,
})
const plan = (goals: Goal[], extra: Partial<PlanInput> = {}) =>
  buildPlan({
    goals, accounts: [], settings: { inflationPct: 3, bonusToGoals: true, spendingMonths: 3 }, takeHome: 5000, spending: 4000,
    bonuses: {}, payrollSavings: 0, today: '2026-12-28', ...extra,
  })

describe('dates and payments', () => {
  it('counts months across years', () => {
    expect(monthsBetween('2026-12', '2027-12')).toBe(12)
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2026-01', 23)).toBe('2027-12')
  })
  it('matches the standard annuity formula', () => {
    // $1,000 a month at 0.5% a month for 10 years grows to $163,879.35.
    expect(paymentNeeded(163_879.35, 0, 120, 0.005)).toBeCloseTo(1000, 1)
    expect(paymentNeeded(1000, 2000, 12, 0)).toBe(0)
  })
})

describe('buildPlan', () => {
  it('splits a target over the months left and finishes on the date', () => {
    const p = plan([goal({})])
    expect(p.goals[0]).toMatchObject({ required: 100, funded: 100, status: 'on-track', finish: '2027-12' })
    expect(p.leftover).toBe(900)
  })
  it('finishes on time with growth and inflation', () => {
    const p = plan([goal({ target: 50_000, saved: 5000, targetDate: '2036-12', returnPct: 6, inflate: true })])
    expect(p.goals[0].target).toBeCloseTo(50_000 * 1.03 ** 10, 2)
    expect(p.goals[0]).toMatchObject({ status: 'on-track', finish: '2036-12' })
  })
  it('funds goals in order and lets later goals use money freed by earlier ones', () => {
    const p = plan([goal({ name: 'first', target: 6000, targetDate: '2027-06' }), goal({ name: 'second', target: 3600 })])
    expect(p.goals[0]).toMatchObject({ required: 1000, funded: 1000, finish: '2027-06' })
    // Nothing for six months, then $600 a month for the last six.
    expect(p.goals[1]).toMatchObject({ funded: 0, status: 'on-track', finish: '2027-12' })
    expect(p.leftover).toBe(-300)
  })
  it('reports late goals with the month they would finish', () => {
    const p = plan([goal({ target: 24_000 })])
    expect(p.goals[0]).toMatchObject({ required: 2000, funded: 1000, status: 'late', finish: '2028-12' })
  })
  it('funds nothing when spending is above take-home pay', () => {
    const p = plan([goal({})], { spending: 5500 })
    expect(p.available).toBe(-500)
    expect(p.goals[0]).toMatchObject({ funded: 0, status: 'short', finish: null })
  })
  it('credits payroll contributions to one goal and lowers what it needs', () => {
    const p = plan([goal({ name: 'a', target: 12_000, payroll: true }), goal({ name: 'b', payroll: true })], { payrollSavings: 700 })
    expect(p.goals[0]).toMatchObject({ required: 300, fromPayroll: 700, finish: '2027-12' })
    expect(p.goals[1].fromPayroll).toBe(0)
  })
  it('uses bonuses to catch up, unless told not to', () => {
    const late = goal({ target: 24_000 })
    expect(plan([late], { bonuses: { 3: 12_000 } }).goals[0].status).toBe('on-track')
    const settings = { inflationPct: 3, bonusToGoals: false, spendingMonths: 3 }
    expect(plan([late], { bonuses: { 3: 12_000 }, settings }).goals[0].status).toBe('late')
  })
  it('handles monthly goals, finished goals and past dates', () => {
    const p = plan([
      goal({ name: 'm', mode: 'monthly', monthlyAmount: 400 }), goal({ name: 'done', saved: 1200 }), goal({ name: 'past', target: 500, targetDate: '2026-10' }),
    ])
    expect(p.goals.map((g) => g.status)).toEqual(['on-track', 'done', 'on-track'])
    expect(p.goals[2]).toMatchObject({ required: 500, finish: '2027-01' })
  })
  it('follows a linked account and spots money counted twice', () => {
    const account: Account = { id: 'a', itemId: 'i', name: 'Savings', mask: null, type: 'depository', subtype: null, balance: 1000 }
    expect(plan([goal({ accountId: 'a', wholeAccount: true })], { accounts: [account] }).goals[0].saved).toBe(1000)
    const shared = [goal({ name: 'x', accountId: 'a', saved: 700 }), goal({ name: 'y', accountId: 'a', saved: 700 })]
    expect(overclaimed(shared, [account])[0].claimed).toBe(1400)
    expect(overclaimed(shared.slice(1), [account])).toEqual([])
  })
})

it('stops asking for a bucket once its month has come, even after you spent it', () => {
  const accounts = [{ id: 'a', balance: 100 } as Account], trip = goal({ accountId: 'a', wholeAccount: true, targetDate: '2026-12' })
  expect(plan([trip], { accounts })).toMatchObject({ required: 0, goals: [{ status: 'done', saved: 100 }] })
  expect(plan([{ ...trip, targetDate: '2027-12' }], { accounts }).required).toBeCloseTo(1100 / 12, 5)
  // Money you keep still has to be saved, late or not.
  expect(plan([{ ...trip, kind: 'long' }], { accounts }).required).toBe(1100)
})
