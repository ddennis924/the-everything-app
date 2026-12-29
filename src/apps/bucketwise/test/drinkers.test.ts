import { expect, it } from 'vitest'
import { drinkers, netSavings } from '../core/drinkers'

const line = (id: string, planned: number | null = 100) => ({ id, label: id, average: 0, planned })
const lines = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => line(id))

it('gives the biggest a leak each and lets the small ones share the last', () => {
  const list = drinkers({ a: 10, b: 900, c: 50, d: 40, e: 30, f: 20 }, lines)
  expect(list.map((d) => [d.id, d.spent])).toEqual([['b', 900], ['c', 50], ['d', 40], ['e', 30], ['rest', 30]])
  expect(list[4]).toMatchObject({ planned: 200, lines: ['f', 'a'] })
})
it('loses no money along the way', () => {
  const totals = { a: 12.5, b: 900, c: 50, d: 40, e: 30, f: 20, g: 7 }
  expect(drinkers(totals, lines).reduce((n, d) => n + d.spent, 0)).toBeCloseTo(Object.values(totals).reduce((a, b) => a + b))
})
it('claims no plan for the shared leak when part of it has none', () => {
  expect(drinkers({ a: 9, b: 8, c: 7, d: 6, e: 5, f: 4 }, [...lines.slice(0, 5), line('f', null)])[4].planned).toBeNull()
})
it('leaves out lines with nothing spent, and lines with more refunded than spent', () => {
  expect(drinkers({ a: 10, b: -40, c: 0 }, lines).map((d) => d.id)).toEqual(['a'])
})
it('counts savings after cards, and leaves loans out', () => {
  expect(netSavings([{ type: 'depository', balance: 4000 }, { type: 'investment', balance: 1000 }, { type: 'credit', balance: 600 }, { type: 'loan', balance: 200_000 }])).toBe(4400)
})
