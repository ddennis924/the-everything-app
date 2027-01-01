import { expect, it } from 'vitest'
import { rules } from './ai'
import { plansIn } from './calendar'
import { addFriend, arrive, byName, closeness, dayBefore, dayToAsk, empty, fromCalendar, halfLife, ignore, isDue, isFriend, linkTo, log, place, setReach, skip, takeBack, trend, unlog, type Data } from './core'
import { outer, settle, spot, whereIs } from './space'

const NOW = '2027-03-01', noon = (day: string) => new Date(`${day}T12:00:00`).getTime()
const one = (close = 0.5): Data => addFriend(empty, 'Robin Vale', close, 0, NOW)
const near = (d: Data, day = NOW) => closeness(d.friends[0], day)

it('starts a friend where you put them, and lets them drift', () => {
  const d = one()
  expect(near(d)).toBeCloseTo(0.5)
  expect(near(d, '2027-04-01')).toBeLessThan(0.45)
  expect(trend(d.friends[0], '2027-05-01')).toBe('apart')
})
it('counts seeing each other more than a call, and a call more than a text', () => {
  const after = (['seen', 'call', 'text'] as const).map((kind) => near(log(one(), 1, { day: NOW, kind, from: 'hand' })))
  expect(after[0]).toBeGreaterThan(after[1])
  expect(after[1]).toBeGreaterThan(after[2])
  expect(after[2]).toBeGreaterThan(0.5)
})
it('counts days, not messages, and a text both ways for more', () => {
  const text = (by: 'me' | 'them') => ({ day: NOW, kind: 'text', from: 'chats', by }) as const
  const a = log(one(), 1, text('them')), b = log(a, 1, text('them')), c = log(b, 1, text('me'))
  expect(near(b)).toBe(near(a))
  expect(near(c)).toBeGreaterThan(near(a))
})
it('is patient with friends you are rarely in touch with', () => {
  const every = (gap: number) => Array.from({ length: 6 }, (_, i) => dayBefore(NOW, i * gap)).reduce((d, day) => log(d, 1, { day, kind: 'seen', from: 'hand' }), one())
  expect(halfLife(every(30).friends[0])).toBeGreaterThan(halfLife(every(3).friends[0]))
  expect(near(every(3))).toBeGreaterThan(near(every(30)))
})
it('puts a friend exactly where you drag them, whatever happened before', () => {
  const d = place(log(one(), 1, { day: NOW, kind: 'seen', from: 'hand' }), 1, 0.2, 1, NOW)
  expect(near(d)).toBeCloseTo(0.2)
})
it('does not move a friend for something you knew when you placed them', () => {
  const past = { day: dayBefore(NOW, 9), kind: 'seen', from: 'calendar' } as const
  expect(near(log(one(), 1, past))).toBeCloseTo(0.5)
  const unsaid = addFriend(empty, 'Robin Vale', undefined, 0, NOW)
  expect(near(log(unsaid, 1, past))).toBeGreaterThan(near(unsaid))
})
it('asks about a name it does not know, and remembers the answer', () => {
  const item = { title: 'Rob 🌵', details: '', source: 'Messages', at: noon(NOW) }
  const d = arrive(one(), item)
  expect(d.strangers).toMatchObject([{ name: 'Rob', hits: [{ day: NOW, kind: 'text' }] }])
  const known = isFriend(d, 'Rob', 1)
  expect(known.strangers).toEqual([])
  expect(near(known)).toBeGreaterThan(0.5)
  expect(arrive(known, { ...item, at: noon('2027-03-02') }).friends[0].contacts).toHaveLength(2)
  expect(byName(known, 'rob')?.id).toBe(1)
})
it('tells iOS which names to drop', () => {
  const drops = (d: Data, title: string) => new RegExp(skip(d), 'i').test(`${title}\n`)
  expect(drops(empty, '24273')).toBe(true)
  expect(drops(empty, 'Robin')).toBe(false)
  expect(drops(ignore(empty, 'Shop (News)'), 'shop (news)')).toBe(true)
})
it('finds friends in past plans, also ones that repeat, and never brings back what you took back', () => {
  const ics = ['BEGIN:VCALENDAR', 'BEGIN:VEVENT', 'UID:a', 'DTSTART;TZID=America/New_York:20270210T190000', 'RRULE:FREQ=WEEKLY;BYDAY=WE;COUNT=3', 'EXDATE;TZID=America/New_York:20270217T190000', 'SUMMARY:Climbing with Ro', ' bin', 'END:VEVENT', 'BEGIN:VEVENT', 'UID:b', 'DTSTART;VALUE=DATE:20270405', 'SUMMARY:Robin visits', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
  const plans = plansIn(ics, NOW)
  expect(plans.map((p) => p.day)).toEqual(['2027-02-10', '2027-02-24'])
  const d = fromCalendar(one(), plans, NOW)
  expect(d.friends[0].contacts.map((c) => c.day)).toEqual(['2027-02-10', '2027-02-24'])
  expect(fromCalendar(takeBack(d, 1), plans, NOW).friends[0].contacts.filter((c) => !c.off)).toHaveLength(1)
  // Two Robins: it can't know which one.
  expect(fromCalendar(addFriend(one(), 'Robin Moss'), plans, NOW).friends.flatMap((f) => f.contacts)).toEqual([])
})
it('undoes what you asked for and keeps what came in by itself', () => {
  const before = one(), asked = place(before, 1, 0.9, 0, NOW)
  const later = arrive(asked, { title: 'Robin Vale', details: '', source: 'WhatsApp', at: noon(NOW) })
  const back = rules.restore(before)(later)
  expect(back.friends[0].base).toBe(before.friends[0].base)
  expect(back.friends[0].contacts).toHaveLength(1)
})
it('opens the right chat, and takes back only your half', () => {
  const d = setReach(setReach(one(), 1, 'phone', '(555) 010-0199'), 1, 'messenger', 'https://m.me/robin.vale?x=1')
  expect(linkTo(d.reach[1], 'phone')).toBe('sms:5550100199')
  expect(linkTo(d.reach[1], 'messenger')).toBe('https://m.me/robin.vale')
  expect(linkTo(setReach(d, 1, 'phone', '').reach[1], 'phone')).toBeNull()
  const text = (by: 'me' | 'them') => ({ day: NOW, kind: 'text', from: 'hand', by }) as const
  const both = log(log(one(), 1, text('them')), 1, text('me')), back = unlog(both, 1, NOW, 'text')
  expect(back.friends[0].contacts).toMatchObject([{ by: 'them' }])
  expect(unlog(back, 1, NOW, 'text').friends[0].contacts[0].off).toBe(true)
})
it('asks about today in the evening, and about yesterday before that', () => {
  expect(dayToAsk(NOW, 21)).toBe(NOW)
  expect(dayToAsk(NOW, 9)).toBe('2027-02-28')
  expect(isDue(empty, NOW)).toBe(false)
  expect(isDue(one(), NOW)).toBe(true)
  expect(isDue({ ...one(), asked: NOW }, NOW)).toBe(false)
  expect(isDue({ ...one(), hour: null }, NOW)).toBe(false)
})
it('puts a finger and a friend in the same place', () => {
  const room = { w: 390, h: 844, top: 110, bottom: 120 }
  for (const angle of [0, 1, 2.5, -2]) for (const close of [0.1, 0.5, 0.9]) {
    const p = spot(close, angle, outer(angle, room)), w = whereIs(p.x, p.y, room)
    expect(w.close).toBeCloseTo(close)
    expect(Math.cos(w.angle - angle)).toBeCloseTo(1)
  }
})
it('moves friends apart who would lie on top of each other', () => {
  const room = { w: 390, h: 844, top: 110, bottom: 120 }, all = [1, 2, 3].map((id) => ({ id, angle: 0.5, close: 0.4 })), to = settle(all, room)
  const at = all.map((f) => spot(f.close, to.get(f.id)!, outer(to.get(f.id)!, room)))
  for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) expect(Math.hypot(at[a].x - at[b].x, at[a].y - at[b].y)).toBeGreaterThan(50)
})
