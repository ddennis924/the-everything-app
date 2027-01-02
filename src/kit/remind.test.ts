import { expect, it } from 'vitest'
import { AHEAD, timesOf } from './remind'

it('reminds each day at its hour, and skips today once it is done', () => {
  const now = new Date(2027, 0, 30, 7, 30), days = (done: boolean, at = now) => timesOf(9, done, at).slice(0, 3).map((t) => `${t.getMonth() + 1}/${t.getDate()} ${t.getHours()}`)
  expect(days(false)).toEqual(['1/30 9', '1/31 9', '2/1 9'])
  expect(days(true)).toEqual(['1/31 9', '2/1 9', '2/2 9'])
  expect(days(false, new Date(2027, 0, 30, 9))).toEqual(['1/31 9', '2/1 9', '2/2 9'])
  expect(timesOf(9, true, now)).toHaveLength(AHEAD)
})
