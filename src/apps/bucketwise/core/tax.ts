import type { FilingStatus, Job, Profile } from './types'
import stateData from './stateTax.json'

type Points = number[][]
interface StateTable { income: Record<string, Points>; payroll: Points; nyc?: Record<string, Points> }
const stateYears = stateData.years as unknown as Record<string, Record<string, StateTable>>

interface FederalYear {
  brackets: Record<FilingStatus, number[]>
  standard: Record<FilingStatus, number>
  socialSecurityCap: number
  childCredit: number
  qbiStart: Record<FilingStatus, number>
  /** Least you can deduct with $1,000 or more of business income. */
  qbiMinimum: number
  deferralLimit: number
  catchUp: number
  /** Cap on deducting state and local taxes, and the income above which it shrinks. */
  saltCap: number
  saltPhaseout: number
}

/**
 * Federal figures by year. Sources: Rev. Proc. 2025-32 (2026), Rev. Proc. 2026-35 (2027), SSA wage
 * base announcements, IRS Notice 2026-66 (2027 retirement limits).
 */
export const FEDERAL: Record<number, FederalYear> = {
  2026: {
    brackets: {
      single: [12_400, 50_400, 105_700, 201_775, 256_225, 640_600],
      joint: [24_800, 100_800, 211_400, 403_550, 512_450, 768_700],
      hoh: [17_700, 67_450, 105_700, 201_750, 256_200, 640_600],
    },
    standard: { single: 16_100, joint: 32_200, hoh: 24_150 },
    socialSecurityCap: 184_500,
    childCredit: 2_200,
    qbiStart: { single: 201_750, joint: 403_500, hoh: 201_750 },
    qbiMinimum: 400,
    deferralLimit: 24_500,
    catchUp: 8_000,
    saltCap: 40_400,
    saltPhaseout: 505_000,
  },
  2027: {
    brackets: {
      single: [12_800, 52_025, 109_125, 208_325, 264_550, 661_375],
      joint: [25_600, 104_050, 218_250, 416_650, 529_100, 793_650],
      hoh: [18_250, 69_650, 109_100, 208_300, 264_550, 661_350],
    },
    standard: { single: 16_600, joint: 33_200, hoh: 24_925 },
    socialSecurityCap: 192_300,
    childCredit: 2_300,
    qbiStart: { single: 208_300, joint: 416_600, hoh: 208_300 },
    qbiMinimum: 415,
    deferralLimit: 25_500,
    catchUp: 8_500,
    saltCap: 40_804,
    saltPhaseout: 510_050,
  },
}
export const TAX_YEARS = Object.keys(FEDERAL).map(Number)

const RATES = [0.1, 0.12, 0.22, 0.24, 0.32, 0.35, 0.37]
const ADDITIONAL_MEDICARE_START: Record<FilingStatus, number> = { single: 200_000, joint: 250_000, hoh: 200_000 }
const CHILD_CREDIT_PHASEOUT: Record<FilingStatus, number> = { single: 200_000, joint: 400_000, hoh: 200_000 }
const QBI_PHASEOUT: Record<FilingStatus, number> = { single: 75_000, joint: 150_000, hoh: 75_000 }

// How states depart from federal rules, as found by comparing each state with PolicyEngine US.
/** Start from federal taxable income, so the federal deduction for business income carries over. */
const ALLOWS_QBI = ['CO', 'ID', 'IA', 'ND']
/** Do not let you deduct half of self-employment tax. */
const TAXES_HALF_SELF_TAX = ['AR', 'MA', 'MI', 'NJ', 'PA']
/** Pre-tax deductions that state payroll taxes leave out of your pay. Other states tax all of it. */
const PAYROLL_EXEMPT: Record<string, ('health' | 'hsa' | 'retirement')[]> = {
  CA: ['health'], CT: ['health', 'hsa'], DE: ['health', 'hsa'],
  HI: ['health', 'hsa', 'retirement'], MD: ['health', 'hsa', 'retirement'],
  RI: ['health', 'hsa', 'retirement'], VT: ['health', 'hsa', 'retirement'],
}

export const STATES: Record<string, string> = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut',
  DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois',
  IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland',
  MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana',
  NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York',
  NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania',
  RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont',
  VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
}

/** Reads a table of [income, tax] points joined by straight lines. The last slope continues past the end. */
export function lookUp(points: Points, x: number): number {
  if (points.length < 2 || x <= points[0][0]) return points[0]?.[1] ?? 0
  let i = points.findIndex((p) => p[0] >= x)
  if (i === -1) i = points.length - 1
  const [x0, y0] = points[i - 1]
  const [x1, y1] = points[i]
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)
}

export function bracketTax(taxable: number, thresholds: number[]): number {
  let tax = 0
  let lower = 0
  RATES.forEach((rate, i) => {
    const upper = thresholds[i] ?? Infinity
    if (taxable > lower) tax += (Math.min(taxable, upper) - lower) * rate
    lower = upper
  })
  return tax
}

export function yearlyPay(job: Job): number {
  return job.unit === 'hour' ? job.amount * job.hoursPerWeek * 52 : job.amount
}

export interface TaxResult {
  gross: number
  health: number
  hsa: number
  /** Your own workplace retirement contributions. */
  retirement: number
  employerMatch: number
  afterTax: number
  federal: number
  socialSecurity: number
  medicare: number
  selfEmployment: number
  state: number
  statePayroll: number
  local: number
  taxes: number
  net: number
  retirementCapped: boolean
  itemizes: boolean
}

/** One year of household income tax. `withBonus: false` leaves bonuses out. */
export function yearlyTax(profile: Profile, withBonus = true): TaxResult {
  const { status } = profile
  const fed = FEDERAL[profile.taxYear]
  const stateTable = stateYears[String(profile.taxYear)]?.[profile.state]
  if (!fed || !stateTable) throw new Error(`No tax tables for ${profile.state} in ${profile.taxYear}`)

  const r: TaxResult = {
    gross: 0, health: 0, hsa: 0, retirement: 0, employerMatch: 0, afterTax: 0, federal: 0, socialSecurity: 0,
    medicare: 0, selfEmployment: 0, state: 0, statePayroll: 0, local: 0, taxes: 0, net: 0, retirementCapped: false,
    itemizes: false,
  }
  let preTaxRetirement = 0
  let medicareBase = 0
  let selfProfit = 0
  let halfSelfTax = 0
  const earned: number[] = []

  for (const who of status === 'joint' ? (['you', 'spouse'] as const) : (['you'] as const)) {
    const jobs = profile.jobs.filter((j) => (status === 'joint' ? j.who === who : true))
    const over50 = who === 'you' ? profile.over50You : profile.over50Spouse
    let limit = fed.deferralLimit + (over50 ? fed.catchUp : 0)
    let wages = 0
    const preTax = { health: 0, hsa: 0, retirement: 0 }
    let profit = 0
    for (const job of jobs) {
      const pay = yearlyPay(job)
      if (job.kind === 'self') {
        profit += pay
        continue
      }
      const total = pay + (withBonus ? job.bonus : 0)
      wages += total
      preTax.health += job.healthMonthly * 12
      preTax.hsa += job.hsaMonthly * 12
      r.afterTax += job.afterTaxMonthly * 12
      const wanted = (total * job.retirementPct) / 100
      const given = Math.min(wanted, limit)
      if (given < wanted - 0.5) r.retirementCapped = true
      limit -= given
      r.retirement += given
      if (!job.retirementRoth) preTax.retirement += given
      r.employerMatch += (total * job.matchPct) / 100
    }

    r.health += preTax.health
    r.hsa += preTax.hsa
    preTaxRetirement += preTax.retirement
    const ficaWages = Math.max(0, wages - preTax.health - preTax.hsa)
    r.socialSecurity += 0.062 * Math.min(ficaWages, fed.socialSecurityCap)
    r.medicare += 0.0145 * ficaWages
    const selfBase = profit * 0.9235
    const selfTax =
      selfBase < 400 ? 0 : 0.124 * Math.min(selfBase, Math.max(0, fed.socialSecurityCap - ficaWages)) + 0.029 * selfBase
    r.selfEmployment += selfTax
    halfSelfTax += selfTax / 2
    medicareBase += ficaWages + (selfBase < 400 ? 0 : selfBase)
    selfProfit += profit
    r.gross += wages + profit
    r.statePayroll += lookUp(stateTable.payroll, wages - (PAYROLL_EXEMPT[profile.state] ?? []).reduce((sum, k) => sum + preTax[k], 0))
    r.local += (wages + profit) * (profile.localPct / 100)
    earned.push(wages + profit)
  }
  r.medicare += 0.009 * Math.max(0, medicareBase - ADDITIONAL_MEDICARE_START[status])
  r.gross += profile.otherIncome

  const agi = Math.max(0, r.gross - r.health - r.hsa - preTaxRetirement - halfSelfTax)
  /** The 20% deduction for self-employment profit, given taxable income before it. */
  const businessDeduction = (before: number) => {
    const income = Math.max(0, selfProfit - halfSelfTax)
    const phase = Math.min(1, Math.max(0, (before - fed.qbiStart[status]) / QBI_PHASEOUT[status]))
    const floor = income >= 1000 ? Math.min(fed.qbiMinimum, before) : 0
    return Math.max(floor, 0.2 * Math.min(income, before) * (1 - phase))
  }

  // A few states tax money that federal law leaves out.
  let stateIncome = agi
  if (profile.state === 'PA') stateIncome += preTaxRetirement
  // New Jersey taxes health premiums, then gives a deduction for medical costs above 2% of income.
  if (profile.state === 'NJ') stateIncome += r.hsa + Math.min(r.health, 0.02 * r.gross)
  if (profile.state === 'CA') stateIncome += r.hsa
  if (TAXES_HALF_SELF_TAX.includes(profile.state)) stateIncome += halfSelfTax
  if (ALLOWS_QBI.includes(profile.state)) stateIncome -= businessDeduction(Math.max(0, agi - fed.standard[status]))
  // Ohio does not tax the first $250,000 of business income.
  if (profile.state === 'OH') stateIncome -= Math.min(250_000, Math.max(0, selfProfit - halfSelfTax))
  stateIncome = Math.max(0, stateIncome)
  const kids = status === 'single' ? 0 : Math.min(4, Math.max(status === 'hoh' ? 1 : 0, profile.kids))
  const read = (tables: Record<string, Points>) => {
    const one = lookUp(tables[`${status}${kids}`], stateIncome)
    const even = status === 'joint' ? tables[`jointEven${kids}`] : undefined
    if (!even) return one
    const total = earned[0] + earned[1]
    const evenness = total > 0 ? (2 * Math.min(earned[0], earned[1])) / total : 0
    return one + (lookUp(even, stateIncome) - one) * evenness
  }
  r.state = Math.max(0, read(stateTable.income))
  if (profile.state === 'NY' && profile.nyc && stateTable.nyc) r.local += Math.max(0, read(stateTable.nyc))

  // Itemize when it beats the standard deduction. Income and property taxes count up to a cap.
  const saltCap = Math.max(10_000, fed.saltCap - 0.3 * Math.max(0, agi - fed.saltPhaseout))
  const itemized = profile.itemized + Math.min(saltCap, r.state + r.local + profile.propertyTax)
  r.itemizes = itemized > fed.standard[status]
  const beforeQbi = Math.max(0, agi - Math.max(fed.standard[status], itemized))
  const taxable = beforeQbi - businessDeduction(beforeQbi)
  const creditCut = 50 * Math.ceil(Math.max(0, agi - CHILD_CREDIT_PHASEOUT[status]) / 1000)
  const childCredit = Math.max(0, profile.kids * fed.childCredit - creditCut)
  // Net investment income tax. Its thresholds are the same as the additional Medicare tax.
  const investmentTax = 0.038 * Math.min(profile.otherIncome, Math.max(0, agi - ADDITIONAL_MEDICARE_START[status]))
  r.federal = Math.max(0, bracketTax(taxable, fed.brackets[status]) - childCredit) + investmentTax

  r.taxes = r.federal + r.socialSecurity + r.medicare + r.selfEmployment + r.state + r.statePayroll + r.local
  r.net = r.gross - r.health - r.hsa - r.retirement - r.afterTax - r.taxes
  return r
}

export interface IncomePrediction {
  year: TaxResult
  /** A month without bonuses, as yearly amounts divided by 12. */
  month: TaxResult
  /** What is left of each bonus after tax, by calendar month (1-12). */
  bonuses: Record<number, number>
  /** Your contributions plus the employer's, per month. */
  payrollSavings: number
}

export function predictIncome(profile: Profile): IncomePrediction {
  const year = yearlyTax(profile)
  const base = yearlyTax(profile, false)
  const month = Object.fromEntries(
    Object.entries(base).map(([k, v]) => [k, typeof v === 'number' ? v / 12 : v]),
  ) as unknown as TaxResult
  const paid = profile.jobs.filter((j) => j.kind === 'w2' && j.bonus > 0 && (profile.status === 'joint' || j.who === 'you'))
  const totalBonus = paid.reduce((sum, j) => sum + j.bonus, 0)
  const bonuses: Record<number, number> = {}
  for (const j of paid) {
    bonuses[j.bonusMonth] = (bonuses[j.bonusMonth] ?? 0) + ((year.net - base.net) * j.bonus) / totalBonus
  }
  return { year, month, bonuses, payrollSavings: (year.retirement + year.employerMatch) / 12 }
}
