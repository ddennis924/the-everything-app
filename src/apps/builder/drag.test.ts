import { expect, it } from 'vitest'
import { lands } from './drag'

const HALF = 300, MOST = 740
const go = (from: number, down: number, speed = 0) => lands(from, from - down, speed, HALF, MOST)

it('closes after a slow pull, a short flick and a long one', () => {
  expect([go(HALF, 40), go(HALF, 200), go(HALF, 10, 400), go(HALF, 150, 2000)]).toEqual(['closed', 'closed', 'closed', 'closed'])
})
it('never goes back up after you pulled it down', () => {
  for (let down = 33; down < MOST; down += 7) for (const speed of [0, 100, 249, 251, 900, 4000]) {
    expect(go(MOST, down, speed)).not.toBe('tall')
    if (down < HALF) expect(go(HALF, down, speed)).toBe('closed')
  }
})
it('goes from full to its lower height, and all the way with a hard flick or a long pull', () => {
  expect([go(MOST, 60), go(MOST, 15, 500), go(MOST, 200, 3500), go(MOST, 500)]).toEqual(['half', 'half', 'closed', 'closed'])
})
it('gets bigger when you pull or flick it up', () => {
  expect([go(HALF, -40), go(HALF, -10, -400), go(HALF, -400)]).toEqual(['tall', 'tall', 'tall'])
})
it('stays open when you change your mind and flick it back up', () => {
  expect([go(HALF, 120, -600), go(MOST, 200, -600)]).toEqual(['half', 'tall'])
})
it('stays where it was after a touch that hardly moved', () => {
  expect([go(HALF, 12), go(HALF, -12), go(MOST, 12), go(MOST, -5)]).toEqual(['half', 'half', 'tall', 'tall'])
})
it('takes a quick short move for a flick, whatever speed iOS gives it', () => {
  expect([lands(HALF, HALF - 20, 0, HALF, MOST, 120), lands(HALF, HALF - 20, 0, HALF, MOST, 900), lands(HALF, HALF - 6, 0, HALF, MOST, 80)]).toEqual(['closed', 'half', 'half'])
})
