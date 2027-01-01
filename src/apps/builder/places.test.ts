import { expect, it } from 'vitest'
import { go, pageAt, still } from './places'

const routes = ['_layout', '(tabs)/_layout', '(tabs)/month/_layout', '(tabs)/month/index', '(tabs)/plan/_layout', '(tabs)/plan/index', '(tabs)/ask', 'goal', 'payments', 'plant/[id]', 'plant/new']
const at = (to: Parameters<typeof pageAt>[2]) => pageAt(routes, 'money', to)!
it('finds the page an address leads to, and only in this app', () => {
  expect(at('/money/month')).toEqual({ route: '(tabs)/month/index', params: {} })
  expect(at({ pathname: '/money/goal', params: { id: 7, no: undefined } })).toEqual({ route: 'goal', params: { id: '7' } })
  expect(at('/money/goal?id=a%20b')).toEqual({ route: 'goal', params: { id: 'a b' } })
  expect(at('/money/plant/new').route).toBe('plant/new')
  expect(at('/money/plant/3')).toEqual({ route: 'plant/[id]', params: { id: '3' } })
  for (const no of ['/', '/ask', '/money/nothing', '/other/month', '/money/_layout']) expect(at(no), no).toBe(null)
})
it('puts a page on top, and lets another tab take the place of everything', () => {
  let s = go([], routes, at('/money/month'), 'push')
  s = go(go(s, routes, at('/money/payments'), 'push'), routes, at('/money/goal'), 'push')
  expect(s.map((p) => p.route)).toEqual(['(tabs)/month/index', 'payments', 'goal'])
  expect(new Set(s.map((p) => p.key)).size).toBe(3)
  expect(go(s, routes, at('/money/payments'), 'navigate')).toHaveLength(2)
  expect(go(s, routes, at('/money/payments'), 'push')).toHaveLength(4)
  expect(go(s, routes, at('/money/payments'), 'replace').map((p) => p.route)).toEqual(['(tabs)/month/index', 'payments', 'payments'])
  expect(go(s, routes, at('/money/plan'), 'navigate').map((p) => p.route)).toEqual(['(tabs)/plan/index'])
  expect(go(s, routes, at('/money/month'), 'navigate')).toEqual([s[0]])
})
it('keeps your place when the code changes, as long as the page is there', () => {
  const s = go(go([], routes, at('/money/month'), 'push'), routes, at('/money/goal'), 'push'), start = at('/money/month')
  expect(still(s, routes, start)).toEqual(s)
  expect(still(s, routes.filter((r) => r !== 'goal'), start)).toEqual([s[0]])
  expect(still(s, routes.filter((r) => !r.includes('month')), at('/money/plan')).map((p) => p.route)).toEqual(['(tabs)/plan/index'])
})
