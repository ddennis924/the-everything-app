import { expect, it, vi } from 'vitest'
import { storage } from '../../../kit/storage'
import { addItems, applySync, emptyData, moveGoal, removeItem, restoreChoices, saveGoal, setBudget, setCategory } from '../store'
import { exampleData } from '../example'
import type { SyncResult } from '../plaid'

const now = new Date('2026-12-28T12:00:00')
const charge = (id: string, extra = {}) => ({ id, accountId: 'a', date: '2026-12-20', amount: 12, name: id, category: 'travel', pending: false, replaces: null, ...extra })
const result = (r: Partial<SyncResult>): SyncResult => ({ accounts: [{ id: 'a', name: 'Checking', mask: null, type: 'depository', subtype: null, balance: 10 }], changed: [], removed: [], cursor: 'c', ready: true, ...r })
const connected = addItems([{ id: 'i', token: 'tok', institution: 'Bank' }], 'bank')(emptyData())

it('adds a connection once', () => {
  expect(JSON.stringify(connected)).not.toContain('tok')
  expect(addItems([{ id: 'i', token: 'x', institution: 'Bank' }], 'bank')(connected).items).toHaveLength(1)
})
it('keeps your category when a pending charge posts, and when a charge is updated', () => {
  let d = applySync('i', result({ changed: [charge('p', { pending: true })] }), now)(connected)
  d = setCategory('p', 'ignore')(d)
  d = applySync('i', result({ changed: [charge('q', { replaces: 'p' })], removed: ['p'] }), now)(d)
  d = applySync('i', result({ changed: [charge('q', { amount: 13 })] }), now)(d)
  expect(d.transactions).toEqual([{ id: 'q', accountId: 'a', date: '2026-12-20', amount: 13, name: 'q', category: 'travel', pending: false, ownCategory: 'ignore' }])
})
it('stays unfinished until history is complete, and drops very old charges', () => {
  const d = applySync('i', result({ ready: false, changed: [charge('old', { date: '2025-10-31' }), charge('new', { date: '2025-11-01' })] }), now)(connected)
  expect(d.items[0].lastSynced).toBeNull()
  expect(d.transactions.map((t) => t.id)).toEqual(['new'])
})
it('ignores a refresh that lands after its bank was disconnected', () => {
  const d = removeItem('i')(applySync('i', result({ changed: [charge('x')] }), now)(connected))
  expect([d.items, d.accounts, d.transactions]).toEqual([[], [], []])
  expect(applySync('i', result({}), now)(d)).toBe(d)
})
it('orders goals and clears budgets', () => {
  const e = exampleData()
  expect(moveGoal('g3', -1)(e).goals.map((g) => g.id)).toEqual(['g1', 'g3', 'g2', 'g4', 'g5'])
  expect(moveGoal('g1', -1)(e)).toBe(e)
  expect(saveGoal({ ...e.goals[0], name: 'New' })(e).goals).toHaveLength(5)
  expect(setBudget('travel', null)(setBudget('travel', 5)(e)).budgets).toEqual(e.budgets)
})
it('keeps a year of heavy spending within phone storage', () => {
  const many = Array.from({ length: 4000 }, (_, i) => charge(`transaction-id-that-is-37-chars-${i}`, { name: 'A Fairly Long Merchant Name' }))
  expect(JSON.stringify(applySync('i', result({ changed: many }), now)(connected)).length).toBeLessThan(2_000_000)
})

it('undoes a choice for every payment with a name, and keeps earlier choices and newer payments', () => {
  const before = setCategory('a1', 'giving')(applySync('i', result({ changed: [charge('a1', { name: 'Sam' }), charge('a2', { name: 'Sam' })] }), now)(connected))
  let d = setCategory('a2', 'dining', true)(before)
  expect(d.rules).toEqual({ sam: 'dining' })
  d = restoreChoices(before)(applySync('i', result({ changed: [charge('a3')] }), now)(d))
  expect(d.rules).toEqual({})
  expect(Object.fromEntries(d.transactions.map((t) => [t.id, t.ownCategory]))).toEqual({ a1: 'giving', a2: undefined, a3: undefined })
})
it('keeps payments saved by an older version, which had them with everything else', async () => {
  const d = exampleData()
  storage.set('bucketwise', JSON.stringify(d))
  storage.set('bucketwise.payments', '')
  vi.resetModules()
  const first = await import('../store')
  first.store.set(first.setBudget('g-food', 1))
  vi.resetModules()
  const { store } = await import('../store')
  expect(store.get().transactions).toEqual(d.transactions)
  expect(store.get().budgets['g-food']).toBe(1)
})
it('keeps the same list when the bank has nothing new', () => {
  const d = applySync('i', result({ changed: [charge('x')] }), now)(connected)
  expect(applySync('i', result({}), now)(d).transactions).toBe(d.transactions)
})
