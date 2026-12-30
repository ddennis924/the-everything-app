import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { linesOf, make, tryOut, undo, type Apps, type Step } from '../../kit/actions'
import { createStore } from '../../kit/store'
import { rules } from './ai'
import { asList, current, daub, emptyData, finished, fromList, isDone, linesFor, listProblem, nextYear, oneAway, putCard, type Card, type Data, type Square } from './core/card'
import { fit } from './core/draw'
import { exampleData } from './example'

beforeEach(() => void vi.useFakeTimers({ now: new Date(2027, 2, 14, 12) }))
afterEach(() => void vi.useRealTimers())

const DAY = '2027-03-14'
let n = 0
const id = () => `t${n++}`
const nine = ['Ant', 'Bee', 'Cat', 'Dog', 'Elk', 'Fox', 'Gnu', 'Hen', 'Ibis']
const data = (list = nine, size?: number): Data => putCard(fromList(2027, list, undefined, size, id))(emptyData())
const setup = (d: Data) => {
  const store = createStore(d), apps: Apps = { Bingo: { ...rules, store } }
  return { store, apps }
}
const step = (name: string, details: Record<string, unknown>): Step => ({ app: 'Bingo', do: name, with: details })
const after = (d: Data, ...steps: Step[]) => tryOut(setup(d).apps, steps).get('Bingo') as Data
const lines = (d: Data, ...steps: Step[]) => linesOf(setup(d).apps, steps)
const at = (d: Data, text: string) => d.cards.flatMap((c) => c.squares).find((s) => s.text === text)!

it('knows every line of a card', () => {
  expect([3, 4, 5].map((s) => linesFor(s).length)).toEqual([8, 10, 12])
  for (const l of linesFor(5)) expect(new Set(l).size).toBe(5)
})
it('frees the middle when one goal is missing, and only on a new card', () => {
  const [card] = data(nine.slice(0, 8)).cards
  expect(card.squares[4].free).toBe(true)
  expect(asList(card)).toEqual(['Ant', 'Bee', 'Cat', 'Dog', '(free)', 'Elk', 'Fox', 'Gnu'].toSpliced(8, 0, 'Hen'))
  expect(data(nine.slice(0, 7)).cards[0].squares.map((s) => s.text)).toEqual([...nine.slice(0, 7), '', ''])
  expect(data(Array.from({ length: 15 }, (_, i) => `G${i}`)).cards[0].squares).toHaveLength(16)
})
it('finishes lines, counts up and says what is close', () => {
  let d = data()
  for (const name of ['Ant', 'Bee']) d = daub(at(d, name), DAY)(d)
  expect(oneAway(d.cards[0]).map((s) => s.text)).toEqual(['Cat'])
  d = after(d, step('save_square', { square: 'Cat', count_to: 2 }))
  d = daub(at(d, 'Cat'), DAY)(d)
  expect(finished(d.cards[0])).toEqual([])
  d = daub(at(d, 'Cat'), DAY)(d)
  expect(finished(d.cards[0])).toEqual([[0, 1, 2]])
  expect(at(d, 'Cat')).toMatchObject({ count: 2, on: DAY })
  expect(daub(at(d, 'Cat'), DAY)(d)).toEqual(d)
})
it('never counts an open spot', () => {
  const d = data(['Only one'])
  expect(d.cards[0].squares.filter(isDone)).toEqual([])
  expect(oneAway(d.cards[0])).toEqual([])
})
it('keeps the ink of goals that stay when the list changes', () => {
  let d = data()
  d = daub(at(d, 'Bee'), DAY)(d)
  d = after(d, step('save_card', { year: 2027, goals: ['bee', 'Ant', 'New'] }))
  expect(d.cards[0].squares.slice(0, 3)).toMatchObject([{ text: 'bee', count: 1, on: DAY }, { text: 'Ant', count: 0 }, { text: 'New', count: 0 }])
})
it('writes a card back from its own list without a change, whatever is on it', () => {
  for (const d of [data(), data(nine.slice(0, 8)), data(['A', '(empty)', 'B', '(free)'], 5), exampleData(DAY)]) {
    const [c] = d.cards, again = { cards: [fromList(c.year, asList(c), c, Math.sqrt(c.squares.length), id)], example: d.example }
    expect(rules.lines(d, again)).toEqual([])
  }
})
it('turns down lists that would not fit', () => {
  expect(listProblem([' '])).toMatch(/at least one/)
  expect(listProblem(Array.from({ length: 26 }, (_, i) => `G${i}`))).toMatch(/26/)
  expect(listProblem(['a', 'A'])).toMatch(/twice/)
  expect(listProblem(['x'.repeat(61)])).toMatch(/too long/)
  expect(listProblem(['(free)', '(free)', 'a'])).toMatch(/one free/)
})
it('picks the card in use, and makes the next one for the year ahead from October', () => {
  const card = (year: number): Card => ({ ...data().cards[0], year }), d: Data = { example: false, cards: [card(2026), card(2028)] }
  expect(current(d, DAY)!.year).toBe(2028)
  expect(current(d, '2026-05-01')!.year).toBe(2026)
  expect(current(d, '2030-05-01')!.year).toBe(2028)
  expect([nextYear('2026-12-30'), nextYear('2027-01-02')]).toEqual([2027, 2027])
})

// A step for every kind of setting. TypeScript fails here when one is added and nobody says how to ask for it.
it('lets you ask for every setting there is', () => {
  const d = data()
  const square: Record<Exclude<keyof Square, 'id'>, Step> = {
    text: step('save_square', { square: 'Ant', text: 'Ape' }), target: step('save_square', { square: 'Ant', count_to: 4 }), count: step('mark_square', { square: 'ant', count: 1 }),
    on: step('mark_square', { square: 'Ant', done: true, on: '2027-01-05' }), free: step('save_square', { square: 'Ant', free: true }),
  }
  for (const [key, s] of Object.entries(square)) {
    const now = after(d, s)
    expect(now.cards[0].squares[0][key as keyof Square], key).not.toEqual(d.cards[0].squares[0][key as keyof Square])
    expect(rules.lines(d, now).length, key).toBeGreaterThan(0)
  }
  const card: Record<keyof Card, Step> = { year: step('save_card', { year: 2028, goals: ['One'] }), squares: step('swap_squares', { square: 'Ant', with: 'Bee' }) }
  for (const s of Object.values(card)) expect(lines(d, s).length).toBeGreaterThan(0)
  for (const s of [step('delete_card', { year: 2027 }), step('clear_square', { square: 'Ant' })]) expect(lines(d, s)).toHaveLength(1)
})
it('shows each change in plain words, and takes it back', () => {
  const { store, apps } = setup(data()), before = store.get()
  expect(lines(before, step('mark_square', { square: 'Bee', done: true }))).toEqual([{ what: 'Bee', was: 'Not done', now: 'Done' }])
  expect(lines(before, step('swap_squares', { square: 'Ant', with: 'Bee' }))[0]).toMatchObject({ what: 'Bee: place', was: 'Row 1, square 2', now: 'Row 1, square 1' })
  expect(lines(before, step('save_card', { year: 2027, goals: nine, size: 5 }))[0]).toMatchObject({ was: '3 by 3', now: '5 by 5' })
  const was = make(apps, [step('save_square', { square: 'Cat', count_to: 12 }), step('mark_square', { square: 'Cat', add: 3 })])
  expect(at(store.get(), 'Cat')).toMatchObject({ target: 12, count: 3, on: null })
  undo(apps, was)
  expect(rules.lines(before, store.get())).toEqual([])
})
it('turns down what makes no sense', () => {
  const d = data(nine.slice(0, 8)), bad: [string, Record<string, unknown>, RegExp][] = [
    ['mark_square', { square: 'Ant' }, /one of/], ['mark_square', { square: 'Ant', done: true, count: 2 }, /one of/], ['mark_square', { square: 'Free', done: true }, /always counts/],
    ['mark_square', { square: 'Ant', done: true, on: '2027-02-30' }, /a day/], ['mark_square', { square: 'Ant', done: true, on: '2027-12-01' }, /has been/], ['mark_square', { square: 'Ant', on: '2027-01-01' }, /finished/],
    ['save_square', { text: 'More' }, /taken/], ['save_square', { square: 'Ant', text: 'bee' }, /already/], ['save_square', { square: 'Ant', free: true }, /free/], ['save_square', { square: 'Ant', place: 2 }, /swap/],
    ['save_card', { year: 2027, goals: nine.concat('Jay'), size: 3 }, /fit/], ['delete_card', { year: 2020 }, /no card/], ['swap_squares', { square: 'Ant', with: 'Ant' }, /same/],
  ]
  for (const [name, details, why] of bad) expect(() => lines(d, step(name, details)), `${name} ${JSON.stringify(details)}`).toThrow(why)
  expect(() => lines(emptyData(), step('save_square', { text: 'x' }))).toThrow(/no card/)
})
it('puts your own card in place of the example', () => {
  const d = exampleData('2026-12-30'), now = after(d, step('save_card', { year: 2027, goals: nine }))
  expect(now).toMatchObject({ example: false, cards: [{ year: 2027 }] })
  expect(now.cards).toHaveLength(1)
  expect(now.cards[0].squares.every((s) => s.count === 0)).toBe(true)
  expect(rules.lines(d, now)[0].what).toBe('The example card')
})
it('tells an AI where everything is', () => {
  expect(rules.setup(exampleData(DAY))).toMatchObject({ cards: [{ year: 2027, size: 5, lines_finished: 1 }] })
  expect(rules.outcome(data())).toBe('2027: 0 of 9 goals done, 0 lines.')
  expect(rules.outcome(emptyData())).toMatch(/no card/)
})
it('fits words in a square without breaking them', () => {
  expect(fit('Swim', 64, 60, 18)).toBe(18)
  expect(fit('Congratulations everyone', 64, 60, 18)).toBeLessThan(10)
})
