import { crc32, inflateSync } from 'node:zlib'
import { expect, it } from 'vitest'
import { rules } from './ai'
import { plansIn } from './calendar'
import { addFriend, arrive, askAt, bring, byName, closeness, dayBefore, dayToAsk, empty, fromCalendar, halfLife, ignore, isDue, isFriend, linkTo, log, namesIn, nudgeFor, place, remove, setReach, shortNames, skip, spare, takeBack, trend, unlog, type Data } from './core'
import { lightsAt } from './horizon'
import { alike, contactOf, decide, keepsOwn, maybe, merged, printOf, withNumbers } from './match'
import { crowdOf, nearest, outer, radius, settle, spot, whereIs } from './space'
import { corona, type Job } from './worlds'

const NOW = '2027-03-01', noon = (day: string) => new Date(`${day}T12:00:00`).getTime()
const one = (close = 0.5): Data => addFriend(empty, 'Robin Vale', close, 0, NOW)
const near = (d: Data, day = NOW) => closeness(d.friends[0], day)

it('starts a friend where you put them, and lets them drift', () => {
  const d = one()
  expect(near(d)).toBeCloseTo(0.5)
  expect(near(d, '2027-04-01')).toBeLessThan(0.45)
  expect(trend(d.friends[0], '2027-05-01')).toBe('apart')
})
const later = (n: number) => dayBefore(NOW, -n)
it('calls it drifting only when it is quiet for longer than usual', () => {
  const fresh = one().friends[0]
  expect(trend(fresh, later(14))).toBe('steady')
  expect(trend(fresh, later(31))).toBe('apart')
  const every = (gap: number) => Array.from({ length: 20 }, (_, i) => dayBefore(NOW, i * gap)).reduce((d, day) => log(d, 1, { day, kind: 'seen', from: 'hand' }), addFriend(empty, 'Robin Vale', 0.5, 0, dayBefore(NOW, 700))).friends[0]
  expect(trend(every(7), later(10))).toBe('steady')
  expect(trend(every(7), later(15))).toBe('apart')
  expect(trend(every(30), later(40))).toBe('steady')
  expect(trend(every(30), later(61))).toBe('apart')
})
it('points out one friend a day, the closest first, and leaves them be after that', () => {
  const d = addFriend(one(0.5), 'Kim Hale', 0.8, 1, NOW), day = later(35)
  expect(nudgeFor(d, later(5))).toBeNull()
  expect(nudgeFor(d, day)?.name).toBe('Kim Hale')
  const put = spare(d, 2, day)
  expect(nudgeFor(put, day)).toBeNull()
  expect(nudgeFor(put, later(36))?.name).toBe('Robin Vale')
  expect(nudgeFor(log(d, 2, { day, kind: 'text', from: 'hand' }), day)?.name).toBe('Robin Vale')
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
it('asks once a day, about the day before', () => {
  expect(dayToAsk(NOW)).toBe('2027-02-28')
  expect([21, 8, 0, null].map((hour) => askAt({ ...empty, hour }))).toEqual([9, 8, 0, null])
  expect(isDue(empty, NOW)).toBe(false)
  expect(isDue(one(), NOW)).toBe(true)
  expect(isDue({ ...one(), asked: NOW }, NOW)).toBe(false)
  expect(isDue({ ...one(), hour: null }, NOW)).toBe(false)
})
/** Opens a picture the way a phone does, and checks every part of it. */
function opened(job: Job) {
  for (let i = 0; i < job.steps; i++) job.step(i)
  const file = Buffer.from(job.done().split(',')[1], 'base64'), view = (at: number) => file.readUInt32BE(at), parts: Buffer[] = []
  expect(file.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
  let at = 8, last = ''
  while (at < file.length) {
    const size = view(at), name = file.toString('latin1', at + 4, at + 8)
    expect(view(at + 8 + size)).toBe(crc32(file.subarray(at + 4, at + 8 + size)))
    if (name === 'IDAT') parts.push(file.subarray(at + 8, at + 8 + size))
    last = name
    at += 12 + size
  }
  expect(last).toBe('IEND')
  const w = view(16), h = view(20), dots = inflateSync(Buffer.concat(parts))
  expect(dots.length).toBe(h * (1 + w * 4))
  /** How much a spot hides on average, from 0 to 255. */
  const spotAt = (fx: number, fy: number) => {
    let alpha = 0
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) alpha += dots[(Math.round(fy * h) + y) * (1 + w * 4) + 4 + (Math.round(fx * w) + x) * 4] / 25
    return { alpha }
  }
  return spotAt
}
it('keeps the light around the star faint', () => {
  const light = opened(corona(120))
  expect(light(0.5, 0.5).alpha).toBe(0)
  expect(light(0.5 + 0.5 / 3 + 0.03, 0.5).alpha).toBeGreaterThan(40)
  expect(light(0.5 + 0.5 / 3 + 0.03, 0.5).alpha).toBeLessThan(190)
  expect(light(0.97, 0.5).alpha).toBeLessThan(6)
})

it('brings people from Contacts, and leaves who is there where they are', () => {
  const d = bring(bring(one(0.8), { name: 'robin vale', phone: '(555) 010-0001' }, 0.25, NOW), { name: 'Kim Hale', phone: '+1 555 010 0002' }, 0.5, NOW)
  expect(d.friends.map((f) => [f.name, Math.round(closeness(f, NOW) * 100)])).toEqual([['Robin Vale', 80], ['Kim Hale', 50]])
  expect(d.reach).toMatchObject({ 1: { phone: '5550100001' }, 2: { phone: '+15550100002' } })
  expect(bring(d, { name: 'Kim Hale', phone: '555 010 0003' }).reach[2].phone).toBe('+15550100002')
})

it('finds a friend in Contacts by name or by number, and never by a guess', () => {
  const d = setReach(addFriend(addFriend(one(), 'Kim', 0.5), 'Alex', 0.5), 2, 'phone', '555 010 0002')
  const all = merged([
    { name: 'Robin  Vale', phones: [], photo: null }, { name: 'robin vale', phones: ['555 010 0001'], photo: 'a' },
    { name: 'Kim Hale', phones: ['+1 (555) 010-0002'], photo: 'b' }, { name: 'Alex Moss', phones: ['555 010 0003'], photo: 'c' }, { name: 'Alex Reed', phones: [], photo: null },
  ])
  const who = (id: number) => contactOf(d, d.friends[id - 1], all)?.name
  expect([who(1), who(2), who(3)]).toEqual(['Robin Vale', 'Kim Hale', undefined])
  expect(maybe(d, d.friends[2], all).map((p) => p.name)).toEqual(['Alex Moss', 'Alex Reed'])
  const full = withNumbers(d, all)
  expect(full.reach).toMatchObject({ 1: { phone: '5550100001' }, 2: { phone: '5550100002' } })
  expect(full.reach[3]).toBeUndefined()
  expect(withNumbers(full, all)).toBe(full)
  // Two with the same number say nothing.
  expect(contactOf(d, d.friends[1], [...all, { name: 'Jo Hale', phones: ['5550100002'], photo: null }])).toBeUndefined()
})
it('follows a new photo in Contacts, and leaves the ones you chose', () => {
  const dots = (n: number) => printOf(Array.from({ length: 16 * 16 * 4 }, (_, i) => (i % 4 === 3 ? 255 : (n + i) % 200)), 16, 16), a = dots(0), same = dots(1), b = dots(90)
  expect(alike(a, same)).toBe(true)
  expect(alike(a, b)).toBe(false)
  expect(decide(undefined, false, a)).toEqual({ take: true, lent: { print: a, on: true } })
  expect(decide({ print: a, on: true }, true, same).take).toBe(false)
  expect(decide({ print: a, on: true }, true, b)).toEqual({ take: true, lent: { print: b, on: true } })
  // From before this was kept.
  expect(decide(undefined, true, a, same)).toEqual({ take: false, lent: { print: a, on: true } })
  expect(decide(undefined, true, a, b)).toEqual({ take: false, lent: { print: a, on: false } })
  // Your own, and one you took away.
  expect(keepsOwn({ print: a, on: false }, true)).toBe(true)
  expect(decide({ print: a, on: false }, false, same).take).toBe(false)
  expect(decide({ print: '', on: false }, false, a)).toEqual({ take: false, lent: { print: a, on: false } })
  expect(decide({ print: a, on: false }, false, b).take).toBe(true)
})

it('forgets the number of someone you remove', () => {
  const d = remove(bring(one(), { name: 'Kim Hale', phone: '555 010 0002' }, 0.5, NOW), 2)
  expect(d.reach[2]).toBeUndefined()
  expect(d.friends.map((f) => f.name)).toEqual(['Robin Vale'])
})
it('reads names with commas between them, each once', () => {
  expect(namesIn(' Kim Hale, Robin Vale,,kim hale\nAlex ')).toEqual(['Kim Hale', 'Robin Vale', 'Alex'])
  expect(namesIn(' , ')).toEqual([])
})
it('puts a finger and a friend in the same place', () => {
  const room = { w: 390, h: 844, top: 110, bottom: 120 }
  for (const angle of [0, 1, 2.5, -2]) for (const close of [0.1, 0.5, 0.9]) {
    const p = spot(close, angle, outer(angle, room)), w = whereIs(p.x, p.y, room)
    expect(w.close).toBeCloseTo(close)
    expect(Math.cos(w.angle - angle)).toBeCloseTo(1)
  }
})
it('writes first names, and more only when two friends share one', () => {
  const d = ['Robin Vale', 'Kim Hale', 'Kim Moss', 'Dr. Reed', 'Alex'].reduce((all, name) => addFriend(all, name, 0.5), empty)
  expect([...shortNames(d.friends).values()]).toEqual(['Robin', 'Kim H.', 'Kim M.', 'Dr. Reed', 'Alex'])
})
it('has room for thirty friends', () => {
  const room = { w: 390, h: 844, top: 119, bottom: 180 }, crowd = crowdOf(30)
  const all = Array.from({ length: 30 }, (_, i) => ({ id: i, angle: i * 2.4, close: 0.04 + 0.85 * (1 - i / 30) ** 1.6 }))
  for (const few of [false, true]) {
    const sized = all.map((f, i) => ({ ...f, r: few ? (i < 12 ? radius(f.close, 0.85) : 7) : radius(f.close, crowd) })), to = settle(sized, room)
    const at = sized.map((f) => ({ r: f.r, ...spot(f.close, to.get(f.id)!, outer(to.get(f.id)!, room)) }))
    const gaps = at.flatMap((a, i) => at.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r))
    // A name of 15 high fits in between.
    expect(Math.min(...gaps), few ? 'with small ones' : 'all of them').toBeGreaterThan(few ? 0 : 13)
  }
})
it('colors the horizon by the time of day', () => {
  expect(lightsAt(13)).toMatchObject({ from: { side: '#7fc0f2' }, to: { side: '#7fc0f2' } })
  expect(lightsAt(19).from.side).toBe('#ee7f86')
  for (let h = 0; h <= 24; h += 0.25) { const { t } = lightsAt(h); expect(t).toBeGreaterThanOrEqual(0); expect(t).toBeLessThan(1) }
})
it('takes hold of the friend under your finger, also of a small one', () => {
  const all = [{ id: 1, x: 100, y: 0, r: 12 }, { id: 2, x: 150, y: 0, r: 12 }]
  expect(nearest(all, 75, 0)?.id).toBe(1)
  expect(nearest(all, 130, 0)?.id).toBe(2)
  expect(nearest(all, 0, 0)).toBeUndefined()
})
it('moves friends apart who would lie on top of each other', () => {
  const room = { w: 390, h: 844, top: 110, bottom: 120 }, all = [1, 2, 3].map((id) => ({ id, angle: 0.5, close: 0.4 })), to = settle(all, room)
  const at = all.map((f) => spot(f.close, to.get(f.id)!, outer(to.get(f.id)!, room)))
  for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) expect(Math.hypot(at[a].x - at[b].x, at[a].y - at[b].y)).toBeGreaterThan(50)
})
