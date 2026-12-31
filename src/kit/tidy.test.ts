import { expect, it } from 'vitest'
import { kept, tidied } from './tidy'

it('lets the phone leave out ums, restarts and what you took back', () => {
  expect(kept('um so can you make the the button blue no wait make it green and uh bigger', 'Can you make the button green and bigger?')).toBe(true)
  expect(kept("Uh, don't, don't change the bottle", "Don't change the bottle.")).toBe(false) // One of two is unsure, so your own words go.
})
it('never lets it add, turn around, answer or sum up', () => {
  const said = "I don't want the button to be red, but keep the size as it is please"
  expect(kept(said, 'I want the button to be red, but keep the size as it is please.')).toBe(false)
  expect(kept(said, "I don't want the button to be blue, but keep the size as it is please.")).toBe(false)
  expect(kept(said, "Sure! I'll keep the size.")).toBe(false)
  expect(kept(said, "Don't.")).toBe(false)
  expect(kept(said, '')).toBe(false)
})
it('uses your own words when the phone is slow, fails or has no model', async () => {
  const said = 'um make the the water bottle bigger please'
  expect(await tidied(said, async () => 'Make the water bottle bigger please.')).toBe('Make the water bottle bigger please.')
  expect(await tidied(said, async () => '')).toBe(said)
  expect(await tidied(said, async () => { throw new Error('no') })).toBe(said)
  expect(await tidied(said, () => new Promise(() => {}), 10)).toBe(said)
  expect(await tidied('Add a counter', async () => 'Counter')).toBe('Add a counter')
})
