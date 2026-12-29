import { expect, it } from 'vitest'
import { exampleData } from '../example'
import { drinkers, intoGroups, netSavings, STARTERS, unusual } from '../core/groups'
import { bucketAccounts } from '../core/plan'
import { monthOf, sortOut } from '../core/sort'
import { CATEGORIES } from '../core/spending'
import type { Transaction } from '../core/types'
import { today } from '../../../kit/date'
import { deleteGroup, emptyData, saveGroup, setCategory } from '../store'

const buy = (id: string, category: string, ownCategory?: string): Transaction => ({ id, accountId: 'card', date: '2026-11-10', amount: 10, name: `Shop ${id}`, category, pending: false, ...(ownCategory && { ownCategory }) })
const card = { id: 'card', itemId: 'i', name: 'Card', mask: null, type: 'credit', subtype: null, balance: 0 }
const month = (list: Transaction[], groups = STARTERS, rules = {}) => monthOf(intoGroups(sortOut(list, [card], rules, '2026-12-28'), groups), '2026-11')

it('puts each kind in exactly one starting group, except what only you can know', () => {
  const held = STARTERS.flatMap((g) => g.holds)
  expect(new Set(held).size).toBe(held.length)
  expect(Object.keys(CATEGORIES).filter((k) => !held.includes(k))).toEqual(['cash', 'other'])
})
it('puts every expense in a group, or asks, and loses no money', () => {
  const m = month(Object.keys(CATEGORIES).map((kind, i) => buy(`${i}`, kind)))
  expect(m.questions.map((t) => t.question)).toEqual(['unsure', 'unsure'])
  expect(Object.values(m.totals).reduce((a, b) => a + b)).toBe(m.spent)
  expect(m.spent).toBe(170)
  expect(m.totals.other).toBe(20)
  expect(Object.keys(m.totals).filter((id) => id !== 'other').sort()).toEqual(STARTERS.map((g) => g.id).sort())
})
it('follows your answer, and asks again when its group is gone', () => {
  expect(month([buy('a', 'other', 'g-fun')])).toMatchObject({ totals: { 'g-fun': 10 }, questions: [] })
  expect(month([buy('a', 'other', 'g-gone')])).toMatchObject({ totals: { other: 10 }, questions: [{ id: 'a' }] })
})
it('shows every group in your order, also one that got nothing', () => {
  const list = drinkers({ 'g-food': 50, 'g-fun': -20 }, STARTERS, [{ id: 'g-food', label: 'Food', average: 0, planned: 80 }])
  expect(list.map((d) => d.id)).toEqual(STARTERS.map((g) => g.id))
  expect(list[2]).toMatchObject({ spent: 50, planned: 80 })
  expect(list[5]).toMatchObject({ spent: 0, planned: null })
})
it('moves a kind to the group you put it in, so it never counts twice', () => {
  const d = saveGroup({ id: 'g-new', name: 'Going out', look: 'dining', holds: ['dining', 'fun'] }, 150)(emptyData())
  expect(d.groups.filter((g) => g.holds.includes('dining')).map((g) => g.id)).toEqual(['g-new'])
  expect(d.groups.find((g) => g.id === 'g-food')!.holds).toEqual(['groceries'])
  expect(d.budgets).toEqual({ 'g-new': 150 })
  const renamed = saveGroup({ ...d.groups[0], name: 'Home' }, null)(d)
  expect(renamed.groups.map((g) => g.name)).toEqual(['Home', 'Bills', 'Food', 'Transport', 'Personal', 'Fun', 'Going out'])
})
it('forgets answers and amounts that pointed at a deleted group', () => {
  let d = { ...emptyData(), transactions: [buy('a', 'other'), buy('b', 'other')] }
  d = saveGroup(d.groups[2], 100)(setCategory('b', 'g-food', true)(setCategory('a', 'g-food')(d)))
  d = deleteGroup('g-food')(d)
  expect(d).toMatchObject({ budgets: {}, rules: {} })
  expect(d.transactions.every((t) => t.ownCategory === undefined)).toBe(true)
  expect(d.groups).toHaveLength(5)
})
it('leaves only the made-up mysteries unsorted in the example', () => {
  const d = exampleData()
  const rows = intoGroups(sortOut(d.transactions, d.accounts, d.rules, today(), bucketAccounts(d.goals)), d.groups)
  // How many there are depends on how far into the month you look.
  expect(rows.filter((t) => t.question && !/BLUE DOOR|ZELLE PAYMENT (TO SAM|FROM ALEX)/.test(t.name))).toEqual([])
})
it('counts savings after cards, and leaves loans out', () => {
  const accounts = [{ id: 'a', type: 'depository', balance: 4000 }, { id: 'b', type: 'investment', balance: 1000 }, { id: 'c', type: 'credit', balance: 600 }, { id: 'd', type: 'loan', balance: 200_000 }, { id: 'away', type: 'depository', balance: 900 }]
  expect(netSavings(accounts)).toBe(5300)
  expect(netSavings(accounts, new Set(['away']))).toBe(4400)
})
it('finds the months a vacation made unusual', () => {
  const back = { ...buy('a', 'bucket'), amount: -10, date: '2026-01-10' }
  expect(unusual(sortOut([back, buy('b', 'dining'), buy('c', 'bucket')], [card], {}, '2026-12-28'))).toEqual(['2026-01', '2025-12'])
})
