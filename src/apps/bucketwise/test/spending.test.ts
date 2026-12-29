import { expect, it } from 'vitest'
import { categorize, summarize } from '../core/spending'

it("puts each of Plaid's labels where it belongs, in both versions of its list", () => {
  const cases: [string, string, string][] = [
    ['LOAN_PAYMENTS', 'CREDIT_CARD_PAYMENT', 'card'], ['LOAN_PAYMENTS', 'MORTGAGE_PAYMENT', 'housing'], ['LOAN_PAYMENTS', 'CAR_PAYMENT', 'loans'], ['LOAN_PAYMENTS', 'BNPL', 'loans'],
    ['LOAN_DISBURSEMENTS', 'PERSONAL', 'ignore'], ['TRANSFER_IN', 'CASH_ADVANCES_AND_LOANS', 'ignore'],
    ['TRANSFER_OUT', 'INVESTMENT_AND_RETIREMENT_FUNDS', 'invest'], ['TRANSFER_IN', 'INVESTMENT_AND_RETIREMENT_FUNDS', 'invest'], ['TRANSFER_OUT', 'CRYPTO', 'invest'],
    ['TRANSFER_OUT', 'SAVINGS', 'saving'], ['TRANSFER_OUT', 'WITHDRAWAL', 'cash'], ['TRANSFER_OUT', 'ACCOUNT_TRANSFER', 'transfer'], ['TRANSFER_OUT', 'TRANSFER_OUT_FROM_APPS', 'transfer'], ['TRANSFER_IN', 'WIRE', 'transfer'],
    ['INCOME', 'WAGES', 'income'], ['INCOME', 'SALARY', 'income'], ['INCOME', 'DIVIDENDS', 'interest'], ['INCOME', 'INTEREST_EARNED', 'interest'], ['INCOME', 'TAX_REFUND', 'taxes'], ['INCOME', 'RENTAL', 'moneyin'],
    ['GOVERNMENT_AND_NON_PROFIT', 'TAX_PAYMENT', 'taxes'], ['RENT_AND_UTILITIES', 'RENT', 'housing'], ['RENT_AND_UTILITIES', 'WATER', 'utilities'], ['OTHER', 'OTHER', 'other'],
  ]
  for (const [primary, detail, want] of cases) expect([detail, categorize(primary, `${primary}_${detail}`)]).toEqual([detail, want])
  expect(categorize(null, null)).toBe('other')
})

const t = (date: string, amount: number, category = 'groceries') => ({ date, amount, category })
const groceries = (list: ReturnType<typeof t>[], months: number, today: string) => {
  const s = summarize(list, {}, months, today)
  return { ...s, value: s.categories.find((c) => c.id === 'groceries')!.average }
}

it('averages full months only, with refunds taken off', () => {
  const list = [t('2026-09-01', 300), t('2026-10-05', 330), t('2026-11-30', 300), t('2026-11-30', -30), t('2026-12-02', 999), t('2026-08-31', 999)]
  const s = groceries(list, 3, '2026-12-28')
  expect(s).toMatchObject({ months: 3 })
  expect(s.value).toBe(300)
})
it('uses only the months the history covers', () => {
  const s = groceries([t('2026-10-20', 500), t('2026-11-10', 200)], 3, '2026-12-28')
  expect(s).toMatchObject({ months: 1 })
  expect(s.value).toBe(200)
})
it('scales up a short history, and copes with none', () => {
  expect(groceries([t('2026-12-14', 100), t('2026-12-20', 50)], 3, '2026-12-28').value).toBeCloseTo(150 / (15 / 30.4), 5)
  expect(groceries([], 3, '2026-12-28')).toMatchObject({ months: 0, value: 0 })
})
it('works in January', () => {
  expect(groceries([t('2026-10-01', 90)], 3, '2027-01-05')).toMatchObject({ months: 3, value: 30 })
})
it('passes over unusual months, unless there are no others', () => {
  const list = [t('2026-08-01', 300), t('2026-09-05', 300), t('2026-10-05', 300), t('2026-11-10', 4800)]
  const usual = (skip: string[], from = list) => summarize(from, {}, 3, '2026-12-28', undefined, skip)
  const value = (x: ReturnType<typeof usual>) => x.categories.find((c) => c.id === 'groceries')!.average
  expect(value(usual([]))).toBe(1800)
  expect([usual(['2026-11', '2026-12']).months, value(usual(['2026-11', '2026-12']))]).toEqual([3, 300])
  expect(value(usual(['2026-11'], [t('2026-11-01', 4800)]))).toBe(4800)
})
