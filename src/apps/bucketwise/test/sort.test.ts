import { describe, expect, it } from 'vitest'
import { canRepeat, connectedTwice, monthOf, nameKey, sortOut, tidy } from '../core/sort'
import type { Account, Transaction } from '../core/types'

const account = (id: string, type: string, subtype: string | null = null, mask: string | null = null, itemId = 'i'): Account => ({ id, itemId, name: id, mask, type, subtype, balance: 0 })
const accounts = [
  account('checking', 'depository', 'checking', '1111'), account('savings', 'depository', 'savings', '4477'), account('card', 'credit', 'credit card', '8866'),
  account('broker', 'investment', 'brokerage'), account('car', 'loan', 'auto'), account('house', 'loan', 'mortgage'),
]
let n = 0
const t = (accountId: string, amount: number, category: string, name = category, date = '2026-11-10', extra: Partial<Transaction> = {}): Transaction => ({ id: `t${n++}`, accountId, amount, category, name, date, pending: false, ...extra })
const sort = (list: Transaction[], rules = {}, today = '2026-12-28') => sortOut(list, accounts, rules, today)
const sum = (list: Transaction[], rules = {}) => {
  const { spent, income, totals, questions } = monthOf(sort(list, rules), '2026-11')
  return { spent, income, totals, asks: questions.map((q) => q.question) }
}

it('never counts investing as spending, whether or not the investment account is connected', () => {
  const expected = { spent: 0, income: 0, totals: { invest: 500 }, asks: [] }
  expect(sum([t('checking', 500, 'invest', 'VANGUARD BUY INVESTMENT')])).toEqual(expected)
  expect(sum([t('checking', 500, 'transfer', 'ACH OUT'), t('broker', -500, 'other', 'Deposit', '2026-11-12')])).toEqual(expected)
  // Plaid's label missed it, but the name gives it away.
  expect(sum([t('checking', 300, 'services', 'FID BKG SVC LLC MONEYLINE'), t('checking', 200, 'transfer', 'SCHWAB BROKERAGE MONEYLINK')])).toEqual(expected)
})
it('does not call money taken out of investments income, or count trades inside them', () => {
  expect(sum([t('broker', 900, 'transfer', 'Withdrawal'), t('checking', -900, 'moneyin', 'BROKER ACH', '2026-11-13')])).toEqual({ spent: 0, income: 0, totals: { invest: -900 }, asks: [] })
  expect(sum([t('broker', 4000, 'other', 'BUY INDEX FUND'), t('broker', -12, 'interest', 'DIVIDEND')])).toMatchObject({ spent: 0, income: 0, totals: { invest: 0 } })
})
it('counts a subscription to a broker, paid by card, as spending', () => {
  expect(sum([t('card', 5, 'invest', 'Robinhood')])).toMatchObject({ spent: 5, totals: { services: 5 } })
})
it('counts what you buy on a card once, and not again when you pay the card', () => {
  const list = [t('card', 80, 'groceries'), t('card', 20, 'dining'), t('checking', 100, 'card', 'PAYMENT TO CARD ENDING IN 8866'), t('card', -100, 'card', 'Payment Thank You', '2026-11-11')]
  expect(sum(list)).toEqual({ spent: 100, income: 0, totals: { groceries: 80, dining: 20, card: 100 }, asks: [] })
  // Some banks label the card's side as a loan payment or a plain transfer.
  for (const label of ['loans', 'transfer', 'other']) expect(sum([list[2], t('card', -100, label, 'AUTOMATIC PAYMENT - THANK YOU')])).toEqual({ spent: 0, income: 0, totals: { card: 100 }, asks: [] })
})
it('asks about a payment to a card that is not connected, because its purchases would be missing', () => {
  expect(sum([t('checking', 350, 'card', 'AMERICAN EXPRESS ACH PMT M1234')]).asks).toEqual(['card'])
  expect(sum([t('checking', 350, 'card', 'PAYMENT TO CARD ENDING IN 8866')]).asks).toEqual([])
  // A payment from yesterday may still be waiting for its other half.
  expect(sort([t('checking', 350, 'card', 'AMERICAN EXPRESS ACH PMT', '2026-12-27')])[0].question).toBeNull()
})
it('counts savings moves once, in either direction', () => {
  expect(sum([t('checking', 400, 'saving', 'TRANSFER TO SAV'), t('savings', -400, 'transfer', 'TRANSFER FROM CHK', '2026-11-11')])).toEqual({ spent: 0, income: 0, totals: { saving: 400 }, asks: [] })
  expect(sum([t('savings', 150, 'transfer', 'TRANSFER TO CHK'), t('checking', -150, 'transfer', 'TRANSFER FROM SAV')])).toEqual({ spent: 0, income: 0, totals: { saving: -150 }, asks: [] })
  expect(sum([t('savings', -400, 'saving', 'FROM ANOTHER BANK')]).totals).toEqual({ saving: 400 })
})
it('counts a loan payment where it leaves, and nothing the lender shows', () => {
  expect(sum([t('checking', 415, 'loans', 'CAR LOAN'), t('car', -415, 'loans', 'Monthly payment'), t('car', 20, 'fees', 'Interest charged')])).toMatchObject({ spent: 415, income: 0, totals: { loans: 415 }, asks: [] })
  expect(sum([t('checking', 2100, 'housing', 'MORTGAGE CO'), t('house', -2100, 'housing')])).toMatchObject({ spent: 2100 })
  expect(sum([t('checking', 415, 'transfer', 'ACH OUT'), t('car', -415, 'loans')])).toMatchObject({ spent: 415, totals: { loans: 415 }, asks: [] })
})
it('keeps refunds, tax and borrowed money out of income, and takes refunds off spending', () => {
  expect(sum([t('card', 130, 'shopping'), t('card', -30, 'shopping'), t('checking', -700, 'taxes'), t('checking', -95, 'ignore'), t('savings', -4, 'transfer', 'INTRST PYMNT')])).toMatchObject({ spent: 100, income: 4, asks: [] })
})
it('asks about payments to people and unexplained deposits, and leaves them out until you answer', () => {
  const list = [t('checking', 40, 'transfer', 'Venmo'), t('checking', -600, 'transfer', 'REMOTE ONLINE DEPOSIT # 1'), t('checking', 70, 'transfer', 'WIRE OUT'), t('checking', -25, 'other', 'MISC CREDIT')]
  expect(sum(list)).toMatchObject({ spent: 0, income: 0, asks: ['person', 'in', 'out', 'in'] })
  list[0].ownCategory = 'dining'
  list[1].ownCategory = 'moneyin'
  expect(sum(list)).toMatchObject({ spent: 40, income: 600, asks: ['out', 'in'] })
})
it('lets a payback cancel the cost it was for', () => {
  expect(sum([t('checking', 90, 'dining'), t('checking', -45, 'transfer', 'Venmo', '2026-11-12', { ownCategory: 'dining' })])).toMatchObject({ spent: 45, income: 0, asks: [] })
})
it('does not pair two things that only happen to match', () => {
  expect(sum([t('checking', 50, 'groceries'), t('card', -50, 'shopping')])).toMatchObject({ spent: 0, totals: { groceries: 50, shopping: -50 } })
  expect(sum([t('checking', 50, 'transfer', 'ZELLE PAYMENT TO SAM', '2026-11-01'), t('savings', -50, 'transfer', 'X', '2026-11-20')]).asks).toEqual(['person', 'in'])
  expect(sum([t('checking', 1500, 'transfer', 'ZELLE PAYMENT TO SAM'), t('checking', -1500, 'transfer', 'ZELLE FROM KIM')]).asks).toEqual(['person', 'person'])
  // Two equal transfers use one arrival each.
  expect(sum([t('checking', 100, 'transfer', 'A'), t('checking', 100, 'transfer', 'A', '2026-11-12'), t('savings', -100, 'transfer', 'B'), t('savings', -100, 'transfer', 'B', '2026-11-12')])).toMatchObject({ totals: { saving: 200 }, asks: [] })
})
it('remembers an answer for the same name, whatever its confirmation number', () => {
  expect(nameKey('ZELLE PAYMENT TO MARIA RIVERA CONF# x7k2p5')).toBe('zelle payment to maria rivera')
  const rules = { 'zelle payment to maria rivera': 'housing' }
  expect(sum([t('checking', 1800, 'transfer', 'Zelle payment to Maria Rivera Conf# abc999')], rules)).toMatchObject({ spent: 1800, asks: [] })
  expect([canRepeat('Venmo'), canRepeat('Zelle payment'), canRepeat('Interac e-Transfer'), canRepeat('Zelle payment to Maria'), canRepeat('Netflix')]).toEqual([false, false, false, true, true])
})
it('knows an e-transfer from a Canadian bank, whatever its code', () => {
  expect(sum([t('checking', 40, 'transfer', 'SEND E-TFR ***aB3'), t('checking', -40, 'transfer', 'E-TRANSFER ***Qrs')]).asks).toEqual(['person', 'person'])
  expect([canRepeat('SEND E-TFR ***aBc'), canRepeat('E-TRANSFER ***Qrs')]).toEqual([false, false])
  expect([tidy('SEND E-TFR ***aBc'), tidy('E-TRANSFER ***QRS')]).toEqual(['Send E-transfer', 'E-transfer'])
})
it('finds both halves of a Canadian transfer when the exchange rate changed in between', () => {
  const list = [t('checking', 72.1, 'card', 'TD VISA PREAUTH PYMT', '2026-11-10', { canadian: 100 }), t('card', -72.4, 'card', 'PREAUTHORIZED PAYMENT', '2026-11-11', { canadian: -100 })]
  expect(sum(list)).toEqual({ spent: 0, income: 0, totals: { card: 72.1 }, asks: [] })
  // The same number in the other currency is another amount.
  expect(sum([list[0], t('savings', -72.1, 'transfer', 'X')]).asks).toEqual(['card', 'in'])
})
it('makes bank text readable', () => {
  expect(['TST* NOODLE PLACE', 'POS PUR 449399193 THE PIZZA PLACE 4205', 'ZELLE PAYMENT TO MARIA RIVERA CONF# x7k2p5', "McDonald's", '123456', 'CARD PAYMENT TO 7781'].map(tidy)).toEqual(['Noodle Place', 'The Pizza Place', 'Zelle Payment to Maria Rivera', "McDonald's", '123456', 'Card Payment'])
})
it('spots an account connected twice', () => {
  const twice = [...accounts, account('checking', 'depository', 'checking', '1111', 'again')]
  expect(connectedTwice(twice).map((a) => a.itemId)).toEqual(['again'])
  expect(connectedTwice(accounts)).toEqual([])
})
it('adds up each day', () => {
  const m = monthOf(sort([t('card', 12, 'dining', 'a', '2026-11-03'), t('card', 8, 'fun', 'b', '2026-11-03'), t('checking', -2000, 'income', 'pay', '2026-11-03'), t('checking', 500, 'invest', 'c', '2026-11-04'), t('card', 9, 'fun', 'd', '2026-10-31')]), '2026-11')
  expect(m.days).toEqual({ '2026-11-03': { spent: 20, income: 2000 } })
  expect(m.list).toHaveLength(4)
})

it('asks about spending nobody could name, and counts it as money out meanwhile', () => {
  expect(sum([t('card', 64, 'other', 'SQ *BLUE DOOR')])).toEqual({ spent: 64, income: 0, totals: { other: 64 }, asks: ['unsure'] })
  expect(sum([t('card', 64, 'other', 'SQ *BLUE DOOR', '2026-11-10', { ownCategory: 'fun' })]).asks).toEqual([])
})

describe('the account of a goal bucket', () => {
  const sums = (list: Transaction[], rules = {}) => {
    const { spent, income, kept, totals, questions } = monthOf(sortOut(list, accounts, rules, '2026-12-28', new Set(['savings'])), '2026-11')
    return { spent, income, kept, bucket: totals.bucket ?? 0, asks: questions.length }
  }
  const into = () => [t('checking', 300, 'saving', 'TRANSFER TO SAV'), t('savings', -300, 'transfer', 'TRANSFER FROM CHK', '2026-11-11')]
  const out = () => [t('savings', 900, 'transfer', 'TRANSFER TO CHK'), t('checking', -900, 'transfer', 'TRANSFER FROM SAV', '2026-11-12')]
  it('is neither spending nor income, but changes what you kept', () => {
    expect(sums(into())).toEqual({ spent: 0, income: 0, kept: -300, bucket: 300, asks: 0 })
    expect(sums(out())).toEqual({ spent: 0, income: 0, kept: 900, bucket: -900, asks: 0 })
    // Also when a rule said this was saving, from before the goal had the account.
    expect(sums(into(), { [nameKey('TRANSFER TO SAV')]: 'saving' })).toMatchObject({ bucket: 300 })
    // Your answer about one payment always wins.
    expect(sums([{ ...into()[0], ownCategory: 'saving' }, into()[1]])).toMatchObject({ bucket: 0, kept: 0 })
  })
  it('makes a vacation paid with that money come out even', () => {
    expect(sums([...out(), t('card', 900, 'travel', 'HOTEL')])).toMatchObject({ spent: 900, kept: 0 })
    // Paying the card straight from it is the same thing.
    expect(sums([t('savings', 900, 'card', 'CARD PAYMENT'), t('card', -900, 'card', 'Payment Thank You'), t('card', 900, 'travel', 'HOTEL')])).toMatchObject({ spent: 900, kept: 0, asks: 0 })
  })
  it('ignores everything else inside it, and never asks', () => {
    expect(sums([t('savings', 40, 'dining', 'CAFE'), t('savings', -2, 'interest', 'Interest paid'), t('savings', 60, 'transfer', 'ZELLE PAYMENT TO SAM'), t('checking', -40, 'income', 'REFUND')])).toMatchObject({ spent: 0, income: 40, kept: 40, asks: 0 })
  })
})
it('counts pay that the bank files as a plain deposit', () => {
  expect(sum([t('checking', -2000, 'transfer', 'ACME INC PAYROLL PPD'), t('checking', -1500, 'transfer', 'Acme', '2026-11-20', { text: 'ACME DIR DEP' })])).toMatchObject({ income: 3500, totals: { income: 3500 }, asks: [] })
  // Money from a person stays a question, whatever they wrote.
  expect(sum([t('checking', -100, 'transfer', 'Zelle from Sam salary')])).toMatchObject({ income: 0, asks: ['person'] })
})
