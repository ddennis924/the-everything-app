import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Ears, On } from './ears'
import { calm, FORGOTTEN, listen, listening, loud, sendSaid, stopListening } from './listen'

let on: On, sent: string[], lost: string[], answer: true | string, final: () => void, may: boolean
const ears: Ears = { allowed: async () => may, start: async (o) => { on = o }, settle: async () => final(), tidy: async () => '', stop: vi.fn() }
const begin = () => listen('here', (t) => { if (answer === true) sent.push(t); return answer }, (t) => lost.push(t), ears)
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms)
beforeEach(() => { vi.useFakeTimers(); sent = []; lost = []; answer = true; final = () => {}; may = true })
afterEach(() => { stopListening(); calm(); vi.useRealTimers() })

it('never sends by itself, however long you think', async () => {
  await begin()
  on.words('Make the', false)
  await wait(30_000)
  on.words('Make the button.', true)
  on.words('No, the', false)
  await wait(30_000)
  expect([sent, listening.get()]).toMatchObject([[], { on: 'on', text: 'Make the button. No, the' }])
})
it('sends all of it once when you press, in its final form, and stops listening', async () => {
  await begin()
  on.words('Make it red.', true)
  on.words('And biger', false)
  final = () => on.words('And bigger.', true)
  void sendSaid()
  expect(listening.get().on).toBe('sending')
  void sendSaid()
  await wait(200)
  expect([sent, listening.get().on, ears.stop]).toEqual([['Make it red. And bigger.'], 'off', expect.anything()])
  on.words('Later', true)
  expect(listening.get().text).toBe('')
})
it('does not wait long for a slow phone', async () => {
  await begin()
  const { settle } = ears
  ears.settle = () => new Promise(() => {})
  on.words('Go', false)
  void sendSaid()
  await wait(1200)
  ears.settle = settle
  expect(sent).toEqual(['Go'])
})
it('gives your words back when they could not go', async () => {
  answer = 'Not connected'
  await begin()
  on.words('Add a counter', false)
  void sendSaid()
  await wait(200)
  expect([sent, lost, listening.get()]).toMatchObject([[], ['Add a counter'], { on: 'off', problem: 'Not connected' }])
  calm()
  expect(listening.get().problem).toBe('')
})
it('gives back what you said when you stop it, and hears nothing after', async () => {
  await begin()
  on.words('Add a', false)
  expect(stopListening()).toBe('Add a')
  on.words('Add a counter', true)
  expect([sent, listening.get().text, listening.get().on]).toEqual([[], '', 'off'])
})
it('keeps your words when it is forgotten, or when iOS takes the microphone', async () => {
  await begin()
  on.words('One', false)
  await wait(FORGOTTEN + 100)
  expect([listening.get().on, lost, sent]).toEqual(['off', ['One'], []])
  await begin()
  on.words('Two', false)
  on.ended('A call came in.')
  expect([lost, listening.get().problem]).toEqual([['One', 'Two'], 'A call came in.'])
})
it('shows your voice before the first word', async () => {
  let ready = () => {}
  const { start } = ears
  ears.start = (o) => { on = o; return new Promise((r) => { ready = r }) }
  void begin()
  await wait(0)
  expect(listening.get().on).toBe('starting')
  on.loud(0.25)
  expect([listening.get().on, loud.get()]).toEqual(['on', 0.5])
  ready()
  ears.start = start
})
it('says what to do without the microphone', async () => {
  may = false
  await begin()
  expect(listening.get()).toMatchObject({ on: 'off', problem: expect.stringContaining('Settings') })
})
