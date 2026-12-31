import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Ears, On } from './ears'
import { FORGOTTEN, listen, listening, PAUSE, sendSaid, stopListening } from './listen'

let on: On, sent: string[], lost: string[], answer: true | string, final: (() => void) | null, may: boolean
const ears: Ears = { allowed: async () => may, start: async (o) => { on = o }, settle: async () => final?.(), stop: vi.fn() }
const begin = () => listen('here', (t) => { if (answer === true) sent.push(t); return answer }, (t) => lost.push(t), ears)
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms)
beforeEach(() => { vi.useFakeTimers(); sent = []; lost = []; answer = true; final = null; may = true })
afterEach(() => { stopListening(); vi.useRealTimers() })

it('waits while you think, and sends once you are done', async () => {
  await begin()
  on.words('Make the', false)
  await wait(PAUSE - 500)
  on.words('Make the button red', false)
  await wait(PAUSE - 500)
  expect(sent).toEqual([])
  final = () => { final = null; on.words('Make the button red.', true) }
  await wait(1000)
  expect(sent).toEqual(['Make the button red.'])
  expect(listening.get()).toMatchObject({ on: 'on', text: '', sent: 1 })
  on.words('And bigger.', true)
  await wait(PAUSE + 500)
  expect(sent).toEqual(['Make the button red.', 'And bigger.'])
})
it('never says the same thing twice when its final form comes late', async () => {
  await begin()
  on.words('Add a counter', false)
  await wait(PAUSE + 500)
  expect(sent).toEqual(['Add a counter'])
  on.words('Add a counter', false)
  expect(listening.get().text).toBe('')
  on.words('Add a counter. And a chart', false)
  expect(listening.get().text).toBe('And a chart')
  on.words('Add a counter. And a chart.', true)
  await wait(PAUSE + 500)
  expect(sent).toEqual(['Add a counter', 'And a chart.'])
})
it('keeps your words when they could not go, and tries again', async () => {
  answer = 'Not connected'
  await begin()
  on.words('Add a counter', false)
  await wait(PAUSE + 500)
  expect(listening.get()).toMatchObject({ text: 'Add a counter', problem: 'Not connected', sent: 0 })
  answer = true
  await wait(PAUSE + 500)
  expect(sent).toEqual(['Add a counter'])
  answer = 'Not connected'
  on.words('Add a counter', true)
  on.words('Red.', true)
  await wait(FORGOTTEN + 2 * PAUSE + 2000)
  expect([listening.get().on, listening.get().problem, lost]).toEqual(['off', 'Not connected', ['Red.']])
})
it('sends at once when you ask it to, also when the phone is slow', async () => {
  await begin()
  ears.settle = () => new Promise(() => {})
  on.words('Go', false)
  void sendSaid()
  void sendSaid()
  await wait(1700)
  expect(sent).toEqual(['Go'])
  ears.settle = async () => final?.()
})
it('gives back what you said when you stop it, and hears nothing after', async () => {
  await begin()
  on.words('Add a', false)
  expect(stopListening()).toBe('Add a')
  on.words('Add a counter', true)
  await wait(PAUSE * 2)
  expect([sent, listening.get().text, listening.get().on]).toEqual([[], '', 'off'])
})
it('stops by itself when it is forgotten, or when iOS takes the microphone', async () => {
  await begin()
  await wait(FORGOTTEN + 100)
  expect(listening.get().on).toBe('off')
  await begin()
  on.words('Half a', false)
  on.ended('A call came in.')
  expect([lost, listening.get().problem]).toEqual([['Half a'], 'A call came in.'])
})
it('says what to do without the microphone', async () => {
  may = false
  await begin()
  expect(listening.get()).toMatchObject({ on: 'off', problem: expect.stringContaining('Settings') })
})
