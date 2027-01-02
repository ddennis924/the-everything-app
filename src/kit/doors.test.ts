import { expect, it, vi } from 'vitest'

const kept = new Map<string, unknown>()
let allowed = false
const health = { has: () => true, asks: async () => true, ask: vi.fn(async () => {}) }
const home = { ask: async () => allowed }
vi.mock('expo', () => ({ requireOptionalNativeModule: (name: string) => (name === 'ReachHealth' ? health : name === 'ReachHome' ? home : null) }))
vi.mock('react-native', () => ({ Linking: {} }))
vi.mock('./storage', () => ({ storage: { get: (k: string) => kept.get(k) ?? null, set: (k: string, v: unknown) => void kept.set(k, v) } }))
const { may, stateOf } = await import('./doors')

it('asks about Health once, also when iOS keeps saying there is more to ask', async () => {
  expect(await stateOf('health')).toBe('ask')
  expect(await may('health')).toBe(true)
  expect(await stateOf('health')).toBe('asked')
  await may('health')
  expect(health.ask).toHaveBeenCalledTimes(1)
})
it('sees it when you turn a no into a yes in Settings', async () => {
  expect(await may('home')).toBe(false)
  expect(await stateOf('home')).toBe('no')
  allowed = true
  expect(await stateOf('home')).toBe('yes')
})
it('says when this iPhone has no such thing', async () => { expect(await stateOf('music')).toBe('gone'); expect(await may('music')).toBe(false) })
