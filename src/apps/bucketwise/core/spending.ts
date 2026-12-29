import type { SpendingSummary, Transaction } from './types'

/** The kinds of spending a bank's label can tell apart. Your groups say where each one goes. */
export const CATEGORIES: Record<string, string> = {
  housing: 'Rent and mortgage',
  utilities: 'Utilities and phone',
  groceries: 'Groceries',
  dining: 'Restaurants and coffee',
  transport: 'Transport and gas',
  loans: 'Loan payments',
  medical: 'Medical',
  shopping: 'Shopping',
  home: 'Home improvement',
  personal: 'Personal care',
  fun: 'Entertainment',
  travel: 'Travel',
  services: 'Services and insurance',
  giving: 'Giving',
  fees: 'Bank fees',
  cash: 'Cash withdrawals',
  other: 'Other',
}

/** Money that came in for good. */
export const INCOME: Record<string, string> = {
  income: 'Pay',
  interest: 'Interest and dividends',
  moneyin: 'Other money in',
}

/** Money that only moved, or that the plan already accounts for somewhere else. */
export const NOT_COUNTED: Record<string, string> = {
  invest: 'Investments',
  saving: 'Savings',
  card: 'Card payments',
  transfer: 'Between your accounts',
  taxes: 'Taxes and refunds',
  ignore: 'Left out',
}

/**
 * Maps Plaid's personal finance category to one of ours. Plaid has two versions of its list, so the
 * detailed names are matched on the words that identify them.
 */
export function categorize(primary: string | null | undefined, detailed: string | null | undefined): string {
  const has = (word: string) => (detailed ?? '').slice(primary?.length ?? 0).includes(word)
  switch (primary) {
    case 'INCOME':
      if (has('TAX_REFUND')) return 'taxes'
      if (has('INTEREST') || has('DIVIDENDS')) return 'interest'
      return /SALARY|WAGES|CONTRACTOR|GIG_ECONOMY|MILITARY/.test(detailed ?? '') ? 'income' : 'moneyin'
    case 'LOAN_DISBURSEMENTS':
      return 'ignore' // Borrowed money is not income.
    case 'TRANSFER_IN':
    case 'TRANSFER_OUT':
      if (has('INVESTMENT') || has('CRYPTO')) return 'invest'
      if (has('SAVINGS')) return 'saving'
      if (has('CASH_ADVANCES')) return 'ignore'
      return has('WITHDRAWAL') ? 'cash' : 'transfer'
    case 'LOAN_PAYMENTS':
      return has('CREDIT_CARD') ? 'card' : has('MORTGAGE') ? 'housing' : 'loans'
    case 'RENT_AND_UTILITIES':
      return has('RENT') ? 'housing' : 'utilities'
    case 'FOOD_AND_DRINK':
      return has('GROCER') ? 'groceries' : 'dining'
    case 'GOVERNMENT_AND_NON_PROFIT':
      return has('TAX') ? 'taxes' : has('DONATION') ? 'giving' : 'other'
    case 'TRANSPORTATION':
      return 'transport'
    case 'MEDICAL':
      return 'medical'
    case 'GENERAL_MERCHANDISE':
      return 'shopping'
    case 'HOME_IMPROVEMENT':
      return 'home'
    case 'PERSONAL_CARE':
      return 'personal'
    case 'ENTERTAINMENT':
      return 'fun'
    case 'TRAVEL':
      return 'travel'
    case 'GENERAL_SERVICES':
      return 'services'
    case 'BANK_FEES':
      return 'fees'
    default:
      return 'other'
  }
}

export const day = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86_400_000
const isoDay = (n: number) => new Date(n * 86_400_000).toISOString().slice(0, 10)

/**
 * Averages spending over the last `months` full calendar months that the data covers. With less than
 * one full month of history, the days available are scaled up to a month.
 */
export function summarize(
  transactions: Pick<Transaction, 'date' | 'amount' | 'category'>[],
  planned: Record<string, number>,
  months: number,
  today: string,
  labels: Record<string, string> = CATEGORIES,
): SpendingSummary {
  const first = transactions.reduce<string | null>((min, t) => (!min || t.date < min ? t.date : min), null)
  let from: string | null = null
  let to: string | null = null
  let length = 0
  if (first) {
    const [year, month] = today.split('-').map(Number)
    to = isoDay(day(`${today.slice(0, 7)}-01`) - 1)
    for (let back = 1; back <= months; back++) {
      const start = new Date(Date.UTC(year, month - 1 - back, 1)).toISOString().slice(0, 10)
      // A month counts as covered when history begins within its first few days.
      if (day(first) > day(start) + 4) break
      from = start
      length = back
    }
    if (!from) {
      from = first
      to = today
      length = Math.max(1, day(today) - day(first) + 1) / 30.4
    }
  }
  const totals: Record<string, number> = {}
  for (const t of transactions) {
    if (from && to && t.date >= from && t.date <= to) totals[t.category] = (totals[t.category] ?? 0) + t.amount
  }
  const average = (id: string) => (length ? (totals[id] ?? 0) / length : 0)
  return {
    months: length,
    from,
    to,
    categories: Object.entries(labels).map(([id, label]) => ({
      id, label, average: Math.max(0, average(id)), planned: planned[id] ?? null,
    })),
    income: Math.max(0, -average('income')),
  }
}
