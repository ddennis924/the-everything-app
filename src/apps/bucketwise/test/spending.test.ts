import { expect, it } from 'vitest'
import { categorize, summarize } from '../core/spending'

it('keeps card payments, transfers, loans received and taxes out of spending', () => {
  expect(categorize('LOAN_PAYMENTS', 'LOAN_PAYMENTS_CREDIT_CARD_PAYMENT')).toBe('transfer')
  expect(categorize('LOAN_PAYMENTS', 'LOAN_PAYMENTS_MORTGAGE_PAYMENT')).toBe('housing')
  expect(categorize('LOAN_PAYMENTS', 'LOAN_PAYMENTS_CAR_PAYMENT')).toBe('loans')
  expect(categorize('LOAN_DISBURSEMENTS', 'LOAN_DISBURSEMENTS_PERSONAL')).toBe('transfer')
  expect(categorize('TRANSFER_OUT', 'TRANSFER_OUT_SAVINGS')).toBe('transfer')
  expect(categorize('TRANSFER_OUT', 'TRANSFER_OUT_WITHDRAWAL')).toBe('cash')
  expect(categorize('GOVERNMENT_AND_NON_PROFIT', 'GOVERNMENT_AND_NON_PROFIT_TAX_PAYMENT')).toBe('taxes')
  expect(categorize('RENT_AND_UTILITIES', 'RENT_AND_UTILITIES_RENT')).toBe('housing')
  expect(categorize('RENT_AND_UTILITIES', 'RENT_AND_UTILITIES_WATER')).toBe('utilities')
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
  expect(s).toMatchObject({ months: 3, from: '2026-09-01', to: '2026-11-30' })
  expect(s.value).toBe(300)
})
it('uses only the months the history covers', () => {
  const s = groceries([t('2026-10-20', 500), t('2026-11-10', 200)], 3, '2026-12-28')
  expect(s).toMatchObject({ months: 1, from: '2026-11-01' })
  expect(s.value).toBe(200)
})
it('scales up a short history, and copes with none', () => {
  expect(groceries([t('2026-12-14', 100), t('2026-12-20', 50)], 3, '2026-12-28').value).toBeCloseTo(150 / (15 / 30.4), 5)
  expect(groceries([], 3, '2026-12-28')).toMatchObject({ months: 0, value: 0 })
})
it('works in January', () => {
  expect(groceries([t('2026-10-01', 90)], 3, '2027-01-05')).toMatchObject({ from: '2026-10-01', to: '2026-12-31', months: 3, value: 30 })
})
