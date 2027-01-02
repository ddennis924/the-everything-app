import { readFileSync } from 'node:fs'
import { expect, it, vi } from 'vitest'

vi.mock('expo', () => ({ requireOptionalNativeModule: () => null }))
const { HEALTH, DOORS, PLACES } = await import('./doors')
const { askDevice, atHome, KINDS, MEASURES } = await import('./reach')

it('asks Health for everything an app can look at', () => {
  for (const [id] of Object.values(MEASURES)) expect(HEALTH.read).toContain(`HKQuantityTypeIdentifier${id}`)
  for (const id of HEALTH.write) expect(HEALTH.read).toContain(id)
})
it('only talks to devices inside your home', async () => {
  for (const a of ['192.168.1.20', '10.0.0.4', '172.16.0.1', '172.31.9.9', '169.254.3.3']) expect(atHome(a), a).toBe(true)
  for (const a of ['8.8.8.8', '172.32.0.1', '192.168.1.20.example.com', 'example.com', '192.168.1.999', '127.0.0.1', '10.0.0.4@example.com', '']) expect(atHome(a), a).toBe(false)
  await expect(askDevice({ address: '8.8.8.8' }, '/')).rejects.toThrow('your own Wi-Fi')
  await expect(askDevice({ address: '10.0.0.4' }, '@example.com/')).rejects.toThrow('your own Wi-Fi')
})
it('has a text for iOS to show with everything it asks', () => {
  const { ios } = JSON.parse(readFileSync('app.json', 'utf8')).expo
  for (const k of ['NSHealthShare', 'NSHealthUpdate', 'NSBluetoothAlways', 'NSLocalNetwork', 'NSAppleMusic', 'NSHomeKit', 'NFCReader', 'NSAlarmKit']) expect(ios.infoPlist[`${k}UsageDescription`], k).toMatch(/^Your apps .+\.$/)
  // iOS finds only the kinds of devices that were named before the app was built.
  for (const k of Object.values(KINDS)) expect(ios.infoPlist.NSBonjourServices).toContain(`${k}._tcp`)
  expect(PLACES.at(-1)).toBe('face')
  expect(Object.keys(DOORS)).toHaveLength(PLACES.length + 1)
})
