import { beforeEach, expect, it, vi } from 'vitest'
import { asking, takeBack } from '../ask/ask'
import { claudeAddress, connectServer, disconnectServer, exchange, keyForClaude, server, serverKey, tidyAddress, Which } from '../ask/server'
import { rules } from '../apps/bucketwise/ai'
import { deleteGoal, emptyData, saveGoal, setBudget } from '../apps/bucketwise/core/changes'
import { exampleData } from '../apps/bucketwise/example'
import { store } from '../apps/bucketwise/store'
import { storage } from '../kit/storage'
import type { Step } from '../kit/actions'
import { claudeKey, handle, type Asked, type Db, type Saved } from './server'

const mine = () => ({ ...exampleData(), example: false })
let apps: Record<string, Saved>, changes: Asked[], count = 0 // Postgres never uses a number twice either.
const db: Db = {
  read: async (app) => apps[app] ?? null,
  write: async (app, s) => void (apps[app] = structuredClone({ main: s.main, apart: s.apart ?? apps[app]?.apart ?? {}, seen: s.seen, zone: s.zone ?? apps[app]?.zone ?? null })),
  asked: async (app, after) => changes.filter((c) => c.step.app === app && c.id > after),
  ask: async (step: Step) => {
    changes.push({ id: ++count, step })
    return count
  },
  clear: async () => { apps = {}; changes = [] },
}
let key: string | undefined, hold: (() => Promise<void>) | undefined
const url = 'https://abc.supabase.co'
beforeEach(async () => {
  if (server.get().url) await disconnectServer() // Each test starts with a phone that has no server.
  apps = {}; changes = []; hold = undefined
  key = serverKey()
  vi.stubGlobal('fetch', async (to: string, init: RequestInit) => {
    if (String(init.body ?? '').includes('"main"')) await hold?.()
    return handle(new Request(to, init), db, { Bucketwise: rules }, key)
  })
  asking.set((s) => ({ ...s, turns: [] }))
  store.set(mine)
})
const claude = async (name: string, args: object = {}) => {
  const res = await fetch(claudeAddress(tidyAddress(url)), { method: 'POST', headers: { 'x-api-key': await keyForClaude() }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) })
  return (await res.json()).result as { isError: boolean; content: { text: string }[] }
}
const again = () => connectServer(url) // Also what a second visit to the screen would do.

it('works out the same key for Claude on both sides, and keeps the two apart', async () => {
  expect(await keyForClaude()).toBe(await claudeKey(serverKey()))
  const as = async (k: string, path: string, method = 'POST') => (await handle(new Request(`https://x/everything/${path}`, { method, headers: { authorization: `Bearer ${k}` }, body: method === 'POST' ? '{}' : undefined }), db, {}, key)).status
  expect(await as('nope', 'mcp')).toBe(401)
  expect(await as('', 'mcp')).toBe(401)
  for (const [path, method] of [['sync', 'POST'], ['copy', 'GET'], ['copy', 'DELETE']]) expect(await as(await keyForClaude(), path, method)).toBe(404)
  expect(await as(serverKey(), 'mcp')).toBe(404)
  key = 'short'
  expect(await as('short', 'copy', 'GET')).toBe(503)
})
it('brings a change from Claude to the phone once, with an Undo', async () => {
  await connectServer(url)
  expect((await claude('look')).content[0].text).toContain('"Food"')
  expect((await claude('Bucketwise-set_group_amount', { group: 'Food', amount: 433 })).isError).toBe(false)
  expect((await claude('look')).content[0].text).toContain('433') // Before the phone has seen it.
  await again()
  expect(store.get().budgets['g-food']).toBe(433)
  expect(asking.get().turns).toHaveLength(1)
  store.set(setBudget('g-food', 500))
  await again()
  expect(store.get().budgets['g-food']).toBe(500)
  expect((apps.Bucketwise.main as { budgets: object }).budgets).toMatchObject({ 'g-food': 500 })
})
it('undoes a change from Claude', async () => {
  await connectServer(url)
  await claude('Bucketwise-delete_goal', { goal: 'Italy trip' })
  await again()
  expect(store.get().goals.some((g) => g.name === 'Italy trip')).toBe(false)
  takeBack(asking.get().turns[0])
  expect(store.get().goals.some((g) => g.name === 'Italy trip')).toBe(true)
})
it('fills a new phone from the copy, and never sends the example or bank sign-ins', async () => {
  store.set((d) => ({ ...d, pending: { linkToken: 'link-secret' } as never }))
  await connectServer(url)
  expect(JSON.stringify(apps)).not.toContain('link-secret')
  await claude('Bucketwise-set_plan', { inflation_percent: 9 })
  store.set(emptyData)
  await again()
  expect(store.get().goals).toHaveLength(mine().goals.length)
  expect(store.get().settings.inflationPct).toBe(9)
  await disconnectServer()
  expect([apps, server.get().url]).toEqual([{}, ''])
  await connectServer(url).catch(() => {}) // Its key is new now, so the server turns it away.
  expect(server.get().url).toBe('')
  store.set(exampleData)
  key = serverKey()
  await connectServer(url)
  expect(apps).toEqual({})
})
it('says what is wrong in plain words', async () => {
  key = 'x'.repeat(64)
  await expect(connectServer(url)).rejects.toThrow(/different key/)
  key = undefined
  await expect(connectServer(url)).rejects.toThrow(/EVERYTHING_KEY/)
  await expect(connectServer('http://plain.example')).rejects.toThrow(/https/)
})
it('asks before one side replaces the other', async () => {
  await connectServer(url)
  const copy = structuredClone(apps)
  storage.set('server', '{}')
  await disconnectServer().catch(() => {}) // The phone forgets its server, as a new one would.
  apps = copy
  key = serverKey()
  store.set(() => setBudget('g-food', 5)(emptyData()))
  await expect(connectServer(url)).rejects.toBeInstanceOf(Which)
  expect(apps).toEqual(copy)
  expect(store.get().goals).toHaveLength(0)
  await connectServer(url, 'server')
  expect(store.get().goals).toHaveLength(mine().goals.length)
})
it('leaves nothing on the server when you disconnect during an upload', async () => {
  let go = () => {}
  const uploading = new Promise<void>((started) => {
    hold = () => new Promise((r) => { go = r; started() })
  })
  const connecting = connectServer(url)
  await uploading
  const leaving = disconnectServer()
  await new Promise((r) => setTimeout(r, 20)) // Long enough for a delete that didn't wait.
  go()
  await Promise.all([connecting, leaving])
  expect(apps).toEqual({})
  expect(server.get().url).toBe('')
})
it('sends everything again when the server lost its copy', async () => {
  await connectServer(url)
  await db.clear()
  await exchange()
  expect((apps.Bucketwise.apart as { transactions: unknown[] }).transactions).toHaveLength(mine().transactions.length)
})
it('never keeps half a copy', async () => {
  const res = await handle(new Request('https://x/everything/sync', { method: 'POST', headers: { 'x-api-key': serverKey() }, body: JSON.stringify({ apps: { Bucketwise: { seen: 0, main: {} } } }) }), db, { Bucketwise: rules }, key)
  expect(await res.json()).toEqual({ apps: { Bucketwise: { has: false, asked: [] } } })
  expect(apps).toEqual({})
})
it('never lets a waiting change land on something else', async () => {
  await connectServer(url)
  await claude('Bucketwise-delete_goal', { goal: 'italy' })
  expect(changes[0].step.with).toEqual({ goal: 'Italy trip' })
  const italy = store.get().goals.find((g) => g.name === 'Italy trip')!
  store.set((d) => saveGoal({ ...italy, id: 'other', name: 'Little Italy trip dinner' })(deleteGoal(italy.id)(d)))
  await again()
  expect(store.get().goals.some((g) => g.id === 'other')).toBe(true)
})
