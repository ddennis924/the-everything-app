import { action, Unclear, type AppRules, type Line } from '../../kit/actions'
import { plural } from '../../kit/text'
import { APPS, clock, daysAgo, daysWaiting, inOrder, newPerson, replied, savePerson, setNever, waited, type Data, type Person } from './core'

// Replies for an AI. Names of people stay on the phone: a server's copy has none, and Claude sees them only once you allow it.

/** A server's copy comes without the people, so there they are missing. */
const peopleOf = (d: Data): Person[] | undefined => d.people

/** Finds someone without ever naming the others, because the answer goes to the AI. */
function person(d: Data, name: string): Person {
  const people = peopleOf(d)
  if (!people) throw new Unclear('The people in Replies are only on the phone. This has to be asked in the app itself.')
  const wanted = name.trim().toLowerCase(), exact = people.filter((p) => p.name.toLowerCase() === wanted)
  const close = exact.length ? exact : people.filter((p) => ` ${p.name.toLowerCase()}`.includes(` ${wanted}`))
  if (close.length === 1) return close[0]
  throw new Unclear(close.length ? `More than one person fits "${name}". Ask for the full name.` : `Nobody called "${name}" is waiting.`)
}

const actions: AppRules<Data>['actions'] = {
  save_person: action('Adds someone who is waiting for a reply from the person, or changes one. Use it for "remind me to answer Sam".', {
    person: { kind: 'text', about: 'Who to change. Leave it out to add someone.' },
    name: { kind: 'text', about: 'The name. Needed for someone new.' },
    app: { kind: 'text', options: APPS.map((a) => a.name), about: 'Where they wrote.' },
    about: { kind: 'text', about: 'What the reply is about, in a few words. Only if the person said so.' },
    waiting_days: { kind: 'number', whole: true, max: 365, about: 'How many days they have waited already. 0 is today.' },
  }, (d: Data, v) => {
    const old = v.person === undefined ? undefined : person(d, v.person), name = v.name ?? old?.name
    if (!name) throw new Unclear('Say who is waiting.')
    if (!old && peopleOf(d)?.some((p) => p.name.toLowerCase() === name.toLowerCase())) throw new Unclear(`"${name}" is already waiting.`)
    return savePerson({
      ...(old ?? newPerson()), name,
      ...(v.app !== undefined && { app: v.app }), ...(v.about !== undefined && { about: v.about }), ...(v.waiting_days !== undefined && { since: daysAgo(v.waiting_days) }),
    })({ ...d, people: d.people ?? [] })
  }),
  replied: action('Takes someone off the list, because they got their reply or need none.', {
    person: { kind: 'text', about: 'Who it is.', needed: true },
  }, (d: Data, v) => replied(person(d, v.person).id)(d)),
  set_never: action('Never adds messages from this name by itself, for shops, banks and codes. Or lets the name in again.', {
    name: { kind: 'text', about: 'The full name, as the notification shows it.', needed: true },
    never: { kind: 'yes', about: 'True leaves it out from now on.', needed: true },
  }, (d: Data, v) => {
    if (!peopleOf(d)) throw new Unclear('The names in Replies are only on the phone. This has to be asked in the app itself.')
    return setNever(v.name, v.never)(d)
  }),
  set_reminder: action('Changes when the daily reminder comes, or turns it off. It only comes when someone is waiting.', {
    hour: { kind: 'number', whole: true, max: 23, orNone: true, about: 'The hour, 0 to 23. Null turns it off.', needed: true },
  }, (d: Data, v) => ({ ...d, hour: v.hour })),
  set_group_chats: action('Changes whether messages in group chats are added too.', {
    allowed: { kind: 'yes', about: 'True adds them.', needed: true },
  }, (d: Data, v) => ({ ...d, groups: v.allowed })),
  set_names_for_claude: action('Changes whether Claude sees who is waiting, or only how many. Suggest it only when the person asks for it.', {
    allowed: { kind: 'yes', about: 'Claude sees the names.', needed: true },
  }, (d: Data, v) => ({ ...d, claude: v.allowed })),
}

const wait = (p: Person) => [`Waiting ${daysWaiting(p) ? `for ${waited(daysWaiting(p))}` : 'since today'}`, p.app, p.about].filter(Boolean).join(', ')
const time = (hour: number | null) => (hour === null ? 'Off' : `Every day at ${clock(hour)}`), yes = (v: boolean) => (v ? 'Yes' : 'No')

function lines(a: Data, b: Data): Line[] {
  const out: Line[] = [], before = peopleOf(a) ?? [], after = peopleOf(b) ?? []
  const put = (what: string, was: string, now: string) => void (was !== now && out.push({ what, was, now }))
  for (const p of before) {
    const now = after.find((x) => x.id === p.id)
    if (now) put(`${p.name}: name`, p.name, now.name)
    put(now?.name ?? p.name, wait(p), now ? wait(now) : 'Off the list')
  }
  for (const p of after) if (!before.some((x) => x.id === p.id)) out.push({ what: p.name, was: '', now: wait(p) })
  put('Never added', a.never?.join(', ') || 'Nobody', b.never?.join(', ') || 'Nobody')
  put('Reminder', time(a.hour), time(b.hour))
  put('Add messages in group chats', yes(a.groups), yes(b.groups))
  put('Let Claude see who is waiting', yes(a.claude), yes(b.claude))
  return out
}

export const rules: AppRules<Data> = {
  about: 'Replies keeps track of people the person still has to write back to, and how long they have waited. It never has what anyone wrote, and it cannot send a message.',
  shares: 'how many people wait for your reply and your reminder',
  examples: ['Remind me to write back to Sam', 'Move my reply reminder to 8 in the evening'],
  actions,
  setup: (d) => {
    const people = peopleOf(d)
    return {
      waiting: !people ? 'known only on the phone' : d.claude ? inOrder(people).map((p) => ({ name: p.name, app: p.app, about: p.about, days: daysWaiting(p) })) : `${plural(people.length, 'name')}, which the person keeps from you. They can say a name themselves, or allow it with set_names_for_claude.`,
      ...(people && d.claude && { never_added: d.never }),
      reminder_hour: d.hour, adds_group_chats: d.groups, claude_sees_names: d.claude,
    }
  },
  outcome: (d) => {
    const people = peopleOf(d)
    if (!people) return 'The phone keeps the list.'
    return people.length ? `${people.length === 1 ? '1 person is' : `${people.length} people are`} waiting for a reply. The longest wait: ${waited(daysWaiting(inOrder(people)[0]))}.` : 'Nobody is waiting for a reply.'
  },
  lines,
  restore: (before) => (d) => {
    const newer = d.people.filter((p) => p.arrived && p.since > (before.heard ?? 0) && !before.people.some((x) => x.id === p.id))
    return { ...before, people: [...before.people, ...newer], heard: d.heard }
  },
}
