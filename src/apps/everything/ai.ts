import { action, find, Unclear, type AppRules, type Line } from '../../kit/actions'
import { today } from '../../kit/date'
import { addFriend, askAt, byName, closeness, dayBefore, empty, ignore, isFriend, lastTime, LATEST, log, place, real, remove, rename, rhythm, setReach, spare, takeBack, trend, type Contact, type Data, type Friend, type Kind, type Reach } from './core'

const percent = (f: Friend) => Math.round(closeness(f) * 100)
const who = { kind: 'text', of: (d: Data) => d.friends, about: 'The friend, by the name on the map.', needed: true } as const
const at = (d: Data, name: string) => find(d.friends, name, 'friend').id
const SAID: Record<Kind, string> = { seen: 'Saw each other', call: 'Called', text: 'Texted' }
const wrote = (c: Contact) => (c.by === 'both' ? 'You both wrote' : c.by === 'me' ? 'You wrote' : c.by === 'them' ? 'They wrote' : 'One of you wrote')
const told = (c: Contact) => `${SAID[c.kind]}, ${c.day}`

/** What an AI can see here, and every change it may make. */
export const rules: AppRules<Data> = {
  about: 'A map of the people around you. You are in the middle, and each friend floats closer or further away. Closeness runs from 0 to 100 and is worked out from the days you were in touch: seeing each other counts most, then a call, then a text. It fades with quiet time, slower for friends you are rarely in touch with anyway. Someone drifts away when it is quiet for twice as long as usual, or for a month when nobody knows what is usual, and the app points out one of them a day. Once a day it asks who you talked to. Notifications and a calendar can fill in more. Faces, friends picked from Contacts and the address of the calendar are added by hand.',
  examples: ['I had dinner with Sam last night', 'Who am I drifting away from?', 'Add my friend Alex, pretty close'],
  actions: {
    add_friend: action('Puts a new friend on the map.', {
      name: { kind: 'text', about: 'What to call them.', needed: true },
      closeness: { kind: 'number', max: 95, about: 'How close they feel now, 0 to 95. Leave it out when nothing was said about it.' },
    }, (d: Data, { name, closeness: close }) => {
      if (byName(d, name)) throw new Unclear(`${name} is already on the map.`)
      return addFriend(d, name, close === undefined ? undefined : close / 100)
    }),
    log_contact: action('Counts a day you were in touch with a friend.', {
      friend: who,
      how: { kind: 'text', options: ['seen', 'call', 'text'], about: 'seen: in person. call: by phone or video. text: any written message.', needed: true },
      days_ago: { kind: 'number', whole: true, max: 365, about: '0 is today, and so is leaving it out.' },
      by: { kind: 'text', options: ['me', 'them', 'both'], about: 'Who wrote, for a text, when known.' },
      automatic: { kind: 'yes', about: 'True only when a linked chat service reports it, not the person.' },
    }, (d: Data, { friend, how, days_ago = 0, by, automatic }) => log(d, at(d, friend), { day: dayBefore(today(), days_ago), kind: how as Kind, from: automatic ? 'chats' : 'hand', ...(by && { by: by as Contact['by'] }) })),
    take_back: action('Takes back the last time in touch with a friend, when it was counted by mistake.', { friend: who }, (d: Data, { friend }) => takeBack(d, at(d, friend))),
    place_friend: action('Moves a friend to how close they feel right now.', { friend: who, closeness: { kind: 'number', max: 95, about: '0 is far away, 95 is right next to you.', needed: true } }, (d: Data, { friend, closeness: close }) => place(d, at(d, friend), close / 100)),
    set_reach: action('Sets where a friend can be written to, so their chat opens from the map.', {
      friend: who,
      through: { kind: 'text', options: ['phone', 'messenger'], about: 'phone: a number, for iMessage. messenger: their Messenger name.', needed: true },
      value: { kind: 'text', about: 'The number or the name.', needed: true },
    }, (d: Data, { friend, through, value }) => setReach(d, at(d, friend), through as keyof Reach, value)),
    rename_friend: action('Changes the name of a friend.', { friend: who, name: { kind: 'text', about: 'The new name.', needed: true } }, (d: Data, { friend, name }) => {
      const id = at(d, friend), other = byName(d, name)
      if (other && other.id !== id) throw new Unclear(`${name} is already on the map.`)
      return rename(d, id, name)
    }),
    also_called: action('Says that a name from a chat or calendar is a friend on the map, so it counts for them.', { friend: who, name: { kind: 'text', about: 'The name as the chat shows it.', needed: true } }, (d: Data, { friend, name }) => {
      const id = at(d, friend), other = byName(d, name)
      if (other && other.id !== id) throw new Unclear(`${name} already belongs to ${other.name}.`)
      return isFriend(d, name, id)
    }),
    ignore_name: action('Leaves out a name that gets in touch, such as a shop or a group.', { name: { kind: 'text', about: 'The name as the notification shows it.', needed: true } }, (d: Data, { name }) => ignore(d, name)),
    stop_ignoring: action('Lets a name that was left out count again.', { name: { kind: 'text', about: 'The name.', needed: true } }, (d: Data, { name }) => ({ ...d, ignored: d.ignored.filter((n) => n.toLowerCase() !== name.toLowerCase()) })),
    set_question_time: action('Sets when the app reminds you each morning to say who you talked to the day before, unless you did already.', { hour: { kind: 'number', whole: true, max: LATEST, orNone: true, needed: true, about: 'The hour, 0 to 16. Null stops asking.' } }, (d: Data, { hour }) => ({ ...d, hour })),
    put_off_nudge: action('Stops pointing out for a month that a friend is drifting away.', { friend: who }, (d: Data, { friend }) => spare(d, at(d, friend))),
    remove_friend: action('Takes a friend off the map, with everything counted for them.', { friend: who }, (d: Data, { friend }) => remove(d, at(d, friend))),
  },
  setup: (d) => ({
    today: today(),
    asks_daily_at_hour: askAt(d),
    last_day_answered: d.asked || null,
    friends: d.friends.map((f) => ({ name: f.name, also_called: f.also, closeness: percent(f), last_month: trend(f), last_in_touch: lastTime(f)?.day ?? null, usual_days_between: rhythm(f), recent: real(f).slice(-12).map((c) => ({ day: c.day, how: c.kind, by: c.by, from: c.from })) })),
    not_on_the_map_yet: d.strangers.map((s) => ({ name: s.name, through: s.source, days: s.hits.length })),
    ignored: d.ignored,
  }),
  outcome: (d) => {
    if (!d.friends.length) return 'Nobody is on the map yet.'
    const near = [...d.friends].sort((a, b) => closeness(b) - closeness(a)), away = d.friends.filter((f) => trend(f) === 'apart').map((f) => f.name)
    return `${near[0].name} is closest, at ${percent(near[0])} of 100. ${away.length ? `Drifting away: ${away.join(', ')}.` : 'Nobody is drifting away.'}`
  },
  lines: (a, b) => {
    const out: Line[] = []
    for (const f of b.friends) {
      const was = a.friends.find((x) => x.id === f.id)
      if (!was) { out.push({ what: f.name, was: '', now: `On the map, ${percent(f)} of 100 close` }); continue }
      if (was.name !== f.name) out.push({ what: 'Name', was: was.name, now: f.name })
      if (was.also.join() !== f.also.join()) out.push({ what: `${f.name} is also`, was: was.also.join(', ') || 'None', now: f.also.join(', ') || 'None' })
      const had = new Map(real(was).map((c) => [told(c), c])), has = new Map(real(f).map((c) => [told(c), c]))
      for (const [k, c] of has) if (!had.has(k)) out.push({ what: f.name, was: '', now: k }); else if (had.get(k)!.by !== c.by) out.push({ what: `${f.name}, ${c.day}`, was: wrote(had.get(k)!), now: wrote(c) })
      for (const k of had.keys()) if (!has.has(k)) out.push({ what: f.name, was: k, now: 'Taken back' })
      for (const [how, what] of [['phone', 'number'], ['messenger', 'Messenger name']] as const) {
        const old = a.reach?.[f.id]?.[how], now = b.reach?.[f.id]?.[how]
        if (old !== now) out.push({ what: `${f.name}'s ${what}`, was: old ?? 'None', now: now ?? 'None' })
      }
      if (a.spared?.[f.id] !== b.spared?.[f.id]) out.push({ what: `Pointing out ${f.name}`, was: a.spared?.[f.id] ? `Put off on ${a.spared[f.id]}` : 'When they drift away', now: b.spared?.[f.id] ? 'Not for a month' : 'When they drift away' })
      if (was.base !== f.base || was.placed !== f.placed) out.push({ what: `How close ${f.name} is`, was: `${percent(was)} of 100`, now: `${percent(f)} of 100` })
    }
    for (const f of a.friends) if (!b.friends.some((x) => x.id === f.id)) out.push({ what: f.name, was: 'On the map', now: 'Gone' })
    if (a.hour !== b.hour) out.push({ what: 'Daily question', was: a.hour === null ? 'Never' : `${a.hour}:00`, now: b.hour === null ? 'Never' : `${b.hour}:00` })
    if (a.ignored.join() !== b.ignored.join()) out.push({ what: 'Left out', was: a.ignored.join(', ') || 'Nobody', now: b.ignored.join(', ') || 'Nobody' })
    return out
  },
  // What came in by itself since then stays.
  restore: (before) => (d) => ({
    ...d,
    ignored: before.ignored,
    reach: before.reach,
    spared: before.spared,
    hour: before.hour,
    strangers: [...d.strangers, ...before.strangers.filter((s) => !d.strangers.some((x) => x.name === s.name))],
    friends: before.friends.map((f) => {
      const now = d.friends.find((x) => x.id === f.id)
      return { ...f, contacts: [...f.contacts, ...(now?.contacts ?? []).filter((c) => (c.from === 'notice' || c.from === 'calendar') && !f.contacts.some((x) => x.day === c.day && x.kind === c.kind))] }
    }),
  }),
  shares: 'the names of your friends, how close they are and which days you were in touch',
}

export const fresh = (d: Data) => !d.friends.length && !d.strangers.length && !d.ignored.length && !d.link && d.next === empty.next
