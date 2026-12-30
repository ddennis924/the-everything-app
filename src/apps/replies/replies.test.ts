import { beforeEach, expect, it } from 'vitest'
import { linesOf, make, tryOut, undo, useTool, type Step } from '../../kit/actions'
import { rules } from './ai'
import { replies } from './app'
import { arrive, daysAgo, daysWaiting, emptyData, inOrder, reminder, replied, setNever, skip, type Data, type Person } from './core'
import { store } from './store'

const apps = { Replies: { ...rules, store } }
const step = (what: string, details: Record<string, unknown>): Step => ({ app: 'Replies', do: what, with: details })
const note = (title: string, details = '', source = 'net.whatsapp.WhatsApp', at = Date.now()) => arrive({ title, details, source, at })
const names = (d: Data) => d.people.map((p) => p.name)
const someone = (name: string, days = 0): Person => ({ id: name, name, since: daysAgo(days) })
beforeEach(() => store.set(emptyData))

it('adds someone who wrote, once, and keeps the first message as the start', () => {
  const first = daysAgo(2), d = note('Robin Hill', '', 'net.whatsapp.WhatsApp', Date.now())(note('Robin Hill', '', 'net.whatsapp.WhatsApp', first)(emptyData()))
  expect(d.people).toMatchObject([{ name: 'Robin Hill', app: 'WhatsApp', since: first, arrived: true }])
  expect(d.heard).toBeGreaterThan(first)
  expect(daysWaiting(d.people[0])).toBe(2)
  // The same name in another app may be someone else. One you added yourself without an app is the same person.
  expect(names(note('Robin Hill', '', 'com.apple.MobileSMS')(d))).toHaveLength(2)
  expect(names(note('robin hill')({ ...emptyData(), people: [someone('Robin Hill')] }))).toHaveLength(1)
})
it('leaves out codes, counts, groups and the names you never want', () => {
  const d = setNever('Corner Shop (Main St.)', true)(emptyData())
  for (const [title, group] of [['28849'], ['728-37'], ['WhatsApp'], [''], ['corner shop (main st.)'], ['Robin', 'Hiking']]) expect(names(note(title, group)(d)), title).toEqual([])
  for (const title of ['+1 (555) 010-0199', 'Corner Shop', 'Zoë', 'WhatsApp Fan']) expect(names(note(title)(d))).toEqual([title])
  expect(names(note('Robin', 'Hiking')({ ...d, groups: true }))).toEqual(['Robin in Hiking'])
  expect(names(note('Corner Shop (Main St.)')(setNever('Corner Shop (Main St.)', false)(d)))).toHaveLength(1)
  // iOS reads the same pattern, so it may only use what both understand.
  expect(skip(d)).not.toMatch(/\(\?|\\[pPk]/)
})
it('never keeps what a message says, because there is no place for it', () => {
  const d = arrive({ title: 'Robin', details: '', source: '', at: 1, body: 'A secret' } as never)(emptyData())
  expect(JSON.stringify(d)).not.toContain('secret')
})
it('says who is waiting, longest first', () => {
  const people = [someone('Ana'), someone('Ben', 4), someone('Cleo', 1)]
  expect(inOrder(people).map((p) => p.name)).toEqual(['Ben', 'Cleo', 'Ana'])
  expect(reminder(people)).toBe('Ben, Cleo and 1 more are waiting for your reply.')
  expect(reminder(people.slice(0, 2))).toBe('Ben and Ana are waiting for your reply.')
  expect(reminder(people.slice(0, 1))).toBe('Ana is waiting for your reply.')
  expect(replies.remind({ ...emptyData(), people: [] })?.body).toBeNull()
  expect(replies.remind({ ...emptyData(), hour: null })).toBeNull()
})
it('keeps names away from the server, and from Claude until you allow it', () => {
  store.set((d) => ({ ...d, people: [someone('Robin Hill'), someone('Robin Lake'), someone('Ana')], never: ['Corner Shop'] }))
  const secret = /Robin|Hill|Lake|Ana|Corner/
  expect(JSON.stringify(Object.fromEntries(Object.entries(store.get()).filter(([k]) => !replies.leaveOut.includes(k))))).not.toMatch(secret)
  expect(JSON.stringify(rules.setup(store.get())) + rules.outcome(store.get())).not.toMatch(secret)
  expect(useTool(apps, [], 'Replies-replied', { person: 'Zed' }, true).content).not.toMatch(secret)
  expect(useTool(apps, [], 'Replies-replied', { person: 'robin' }, true).content).not.toMatch(/Hill|Lake|Ana|Corner/)
  expect(JSON.stringify(rules.setup({ ...store.get(), claude: true }))).toContain('Robin Hill')
})
it('works on a server, whose copy has no people', () => {
  const { people: _p, never: _n, heard: _h, ...copy } = emptyData(), there = { Replies: { ...rules, store: { get: () => copy as Data, set() {} } } }
  expect(() => rules.setup(copy as Data)).not.toThrow()
  expect(linesOf(there, [step('save_person', { name: 'Ana' })], true)).toHaveLength(1)
  expect(linesOf(there, [step('set_reminder', { hour: 8 })], true)).toHaveLength(1)
  for (const s of [step('replied', { person: 'Ana' }), step('set_never', { name: 'Ana', never: true })]) expect(() => tryOut(there, [s], true)).toThrow('only on the phone')
})
it('takes someone off by part of a name, and puts them back with Undo', () => {
  store.set((d) => ({ ...d, people: [someone('Robin Hill', 2), someone('Ana')] }))
  const before = make(apps, [step('replied', { person: 'Robin' })])
  expect(names(store.get())).toEqual(['Ana'])
  store.set(note('Zoë', '', '', Date.now() + 1))
  undo(apps, before)
  expect(names(store.get())).toEqual(['Robin Hill', 'Ana', 'Zoë'])
  expect(replied('Ana')(store.get()).people).toHaveLength(2)
})
// TypeScript fails here when a setting is added and nobody says how to ask for it.
it('lets you ask for every setting there is', () => {
  const d: Data = { ...emptyData(), people: [someone('Ana')] }
  store.set(() => d)
  const settings: Record<Exclude<keyof Data, 'heard'>, Step> = {
    people: step('save_person', { name: 'Ben' }), never: step('set_never', { name: 'Corner Shop', never: true }), hour: step('set_reminder', { hour: null }), groups: step('set_group_chats', { allowed: true }), claude: step('set_names_for_claude', { allowed: true }),
  }
  const person: Record<Exclude<keyof Person, 'id' | 'arrived'>, Step> = {
    name: step('save_person', { person: 'Ana', name: 'Anna' }), app: step('save_person', { person: 'Ana', app: 'Signal' }), about: step('save_person', { person: 'Ana', about: 'Saturday' }), since: step('save_person', { person: 'Ana', waiting_days: 5 }),
  }
  for (const [key, s] of Object.entries({ ...settings })) {
    expect((tryOut(apps, [s]).get('Replies') as never)[key], key).not.toEqual(d[key as keyof Data])
    expect(linesOf(apps, [s]).length, key).toBeGreaterThan(0)
  }
  for (const [key, s] of Object.entries(person)) {
    expect((tryOut(apps, [s]).get('Replies') as Data).people[0][key as keyof Person], key).not.toEqual(d.people[0][key as keyof Person])
    expect(linesOf(apps, [s]).length, key).toBeGreaterThan(0)
  }
})
