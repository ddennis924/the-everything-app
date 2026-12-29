import { describe, expect, it } from 'vitest'
import { bracketTax, lookUp, predictIncome, yearlyTax, FEDERAL } from '../core/tax'
import type { Job, Profile } from '../core/types'
import table from '../core/stateTax.json'
import cases from './taxCases.json'

const job = (j: Partial<Job>): Job => ({
  id: 'j', name: 'Job', who: 'you', kind: 'w2', amount: 0, unit: 'year', hoursPerWeek: 40, bonus: 0, bonusMonth: 12, retirementPct: 0,
  retirementRoth: false, matchPct: 0, healthMonthly: 0, hsaMonthly: 0, afterTaxMonthly: 0, ...j,
})
const profile = (p: Partial<Profile>): Profile => ({
  taxYear: 2027, status: 'single', kids: 0, state: 'TX', nyc: false, localPct: 0, over50You: false, over50Spouse: false, jobs: [], otherIncome: 0, propertyTax: 0, itemized: 0, ...p,
})

describe('against PolicyEngine US', () => {
  const results = (cases as any[]).map((c) => {
    const jobs = c.people.flatMap((p: any, n: number) => {
      const who = n ? 'spouse' : 'you'
      return [
        job({ who, amount: p.wages, retirementPct: p.wages ? (p.k401 / p.wages) * 100 : 0, healthMonthly: p.health / 12, hsaMonthly: p.hsa / 12 }),
        job({ who, kind: 'self', amount: p.profit }),
      ]
    })
    const mine = yearlyTax(profile({ taxYear: c.year, status: c.status, kids: c.kids, state: c.state, jobs, otherIncome: c.interest }))
    return { c, mine, name: `${c.year} ${c.state} ${c.status} ${c.kids} ${JSON.stringify(c.people)}` }
  })
  // The model deducts an estimate of state tax withheld, where this app deducts the tax owed, so
  // households that itemize are compared more loosely.
  it('federal matches to within 2% for households that itemize', () => {
    const off = results.filter((r) => r.c.expected.itemizes || r.mine.itemizes).map((r) => ({ name: r.name, diff: Math.round(r.mine.federal - r.c.expected.federal), theirs: r.c.expected.federal }))
    expect(off.length).toBeGreaterThan(3)
    expect(off.filter((r) => Math.abs(r.diff) > r.theirs * 0.02)).toEqual([])
  })
  for (const [key, within] of [['federal', 25], ['socialSecurity', 2], ['medicare', 2], ['selfEmployment', 2], ['statePayroll', 20], ['state', 120]] as const) {
    it(`${key} matches to within $${within} a year`, () => {
      const off = results.filter((r) => key !== 'federal' || !(r.c.expected.itemizes || r.mine.itemizes)).map((r) => ({ name: r.name, diff: Math.round(r.mine[key] - r.c.expected[key]), theirs: r.c.expected[key] })).filter((r) => Math.abs(r.diff) > within)
      expect(off).toEqual([])
    })
  }
})

describe('by hand', () => {
  it('works out a single filer on $100,000 in Texas for 2027', () => {
    // 100,000 - 16,600 = 83,400 taxable: 1,280 + 4,707 + 6,902.50
    const r = yearlyTax(profile({ jobs: [job({ amount: 100_000 })] }))
    expect(r.federal).toBeCloseTo(12_889.5, 2)
    expect(r.socialSecurity).toBeCloseTo(6200, 2)
    expect(r.medicare).toBeCloseTo(1450, 2)
    expect(r.net).toBeCloseTo(100_000 - 12_889.5 - 7650, 2)
  })
  it('turns hourly pay into yearly pay', () => {
    expect(yearlyTax(profile({ jobs: [job({ amount: 30, unit: 'hour' })] })).gross).toBe(62_400)
  })
  it('caps retirement contributions at the legal limit, across jobs', () => {
    const jobs = [job({ amount: 150_000, retirementPct: 15 }), job({ id: 'k', amount: 50_000, retirementPct: 15 })]
    expect(yearlyTax(profile({ jobs }))).toMatchObject({ retirement: 25_500, retirementCapped: true })
    expect(yearlyTax(profile({ jobs, over50You: true }))).toMatchObject({ retirement: 30_000, retirementCapped: false })
  })
  it('taxes Roth contributions now and pre-tax ones later', () => {
    const tax = (retirementRoth: boolean) => yearlyTax(profile({ jobs: [job({ amount: 100_000, retirementPct: 10, retirementRoth })] })).federal
    expect(tax(true) - tax(false)).toBeCloseTo(2200, 2)
  })
  it('separates bonuses from a normal month', () => {
    const p = predictIncome(profile({ jobs: [job({ amount: 90_000, bonus: 10_000, bonusMonth: 3 })] }))
    expect(p.month.net * 12 + p.bonuses[3]).toBeCloseTo(p.year.net, 6)
    expect(p.bonuses[3]).toBeCloseTo(10_000 * (1 - 0.22 - 0.0765), 2)
  })
  it('adds local tax and ignores a spouse’s earnings split when filing alone', () => {
    expect(yearlyTax(profile({ localPct: 2, jobs: [job({ amount: 50_000 })] })).local).toBe(1000)
    expect(yearlyTax(profile({ jobs: [job({ amount: 50_000, who: 'spouse' })] })).gross).toBe(50_000)
  })
  it('handles no income', () => {
    expect(yearlyTax(profile({})).net).toBe(0)
  })
  it('reads tables between and past their points', () => {
    const t = [[0, 0], [100, 0], [200, 10]]
    expect([50, 150, 300].map((x) => lookUp(t, x))).toEqual([0, 5, 20])
    expect(bracketTax(12_800, FEDERAL[2027].brackets.single)).toBe(1280)
  })
})

it('has every state for every tax year', () => {
  for (const year of Object.keys(FEDERAL)) expect(Object.keys((table.years as any)[year])).toHaveLength(51)
})
