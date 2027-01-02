import { action, find, Unclear, type AppRules, type Field, type Line } from '../../kit/actions'
import { addStep, clipsOf, complete, doneOn, dreamOf, editStep, empty, finish, keepStep, KINDS, left, MOST, moveStep, removeDream, removeStep, reopen, setDream, startOver, stepsOf, streakOn, thisDay, timeOf, type Data, type Kind } from './core'
import { photoOf, shiftTo, VIEWS } from './photos'

const STEP = { kind: 'text', about: 'The thing, by its name.', needed: true, of: (d: Data) => stepsOf(d) } as const satisfies Field
const idOf = (d: Data, name: string) => find(stepsOf(d), name, 'thing').id
const stateOf = (d: Data, id: string) => (doneOn(d).includes(id) ? 'Done' : 'Still to do')
/** What there is of a dream: the words, or that it was spoken. */
const dreamIn = (d: Data, day: string) => dreamOf(d, day) || (clipsOf(d, day).length ? 'Spoken' : '')
const view = (d: Data) => VIEWS[photoOf(thisDay(), d.view ?? 0)]

/** What an AI can see here, and every change it may make. */
export const rules: AppRules<Data> = {
  about: 'Dawn, a morning routine for someone who wants to be held to it. One tap starts it, and it leads through one thing at a time. Nothing can be skipped, and something taken out still counts today. Full mornings in a row make a streak. Every seven in a row earn a freeze, which saves the streak on a missed day, and two can be held. The streak is worked out from what was done and can\'t be set. It calls until the morning is done.',
  examples: ['Remind me at 7:15 every morning', 'Add making my bed after the water', 'Show me the beach today'],
  actions: {
    add_step: action('Adds a thing to the morning. Eight is the most, and fewer is better.', {
      name: { kind: 'text', about: 'What to do, in a few words.', needed: true },
      note: { kind: 'text', about: 'A short line under it.' },
      place: { kind: 'number', about: 'Its place, where 1 is the top. Leave it out for last.', min: 1, max: MOST, whole: true },
      kind: { kind: 'text', about: '"do" for most things. "breathe" leads three slow breaths, "drink" shows a glass to drink, "dream" asks for last night\'s dream, and "orbit" asks who you talked to yesterday, with the faces from Orbit.', options: KINDS },
    }, (d: Data, { name, note, place, kind }) => {
      if (stepsOf(d).length >= MOST) throw new Unclear(`A morning holds ${MOST} things at most. Take one out first. It leaves tomorrow.`)
      return addStep({ name, note: note ?? '', kind: (kind ?? 'do') as Kind }, place)(d)
    }),
    change_step: action('Changes the words of a thing, or its place.', {
      step: STEP,
      name: { kind: 'text', about: 'Its new name.' },
      note: { kind: 'text', about: 'The new line under it.' },
      place: { kind: 'number', about: 'Its new place, where 1 is the top.', min: 1, max: MOST, whole: true },
    }, (d: Data, { step, name, note, place }) => {
      const id = idOf(d, step), edited = editStep(id, { ...(name !== undefined && { name }), ...(note !== undefined && { note }) })(d)
      return place === undefined ? edited : moveStep(id, place)(edited)
    }),
    clear_note: action('Takes away the line under a thing.', { step: STEP }, (d: Data, { step }) => editStep(idOf(d, step), { note: '' })(d)),
    remove_step: action('Takes a thing out of the morning from tomorrow on. It still counts today, on purpose.', { step: STEP }, (d: Data, { step }) => removeStep(idOf(d, step))(d)),
    keep_step: action('Keeps a thing that was going to leave tomorrow.', { step: STEP }, (d: Data, { step }) => keepStep(idOf(d, step))(d)),
    mark_step: action('Says whether a thing is done this morning. Use "done" only when the person says they really did it, never to let them skip it.', { step: STEP, as: { kind: 'text', about: 'How it stands.', needed: true, options: ['done', 'to do'] } }, (d: Data, { step, as }) => (as === 'done' ? finish : reopen)(idOf(d, step))(d)),
    add_to_dream: action("Writes down last night's dream, or adds to it. For a long dream, use it several times.", { text: { kind: 'text', about: 'The dream in their own words.', needed: true } }, (d: Data, { text }) => {
      const had = dreamOf(d), step = stepsOf(d).find((s) => s.kind === 'dream'), next = setDream(had ? `${had.trimEnd()}\n${text}` : text)(d)
      return step ? finish(step.id)(next) : next
    }),
    remove_dream: action('Throws away the dream of one day.', { day: { kind: 'text', about: 'The day, as YYYY-MM-DD.', needed: true } }, (d: Data, { day }) => {
      if (!dreamIn(d, day)) throw new Unclear(`There is no dream on ${day}.`)
      return removeDream(day)(d)
    }),
    set_wake_call: action('Sets when to start calling each morning. It calls five times, over 70 minutes, until the morning is done.', { time: { kind: 'text', about: 'The time as HH:MM, on a 24-hour clock.', needed: true } }, (d: Data, { time }) => {
      const m = /^(\d{1,2}):(\d{2})$/.exec(time), wake = m ? Number(m[1]) * 60 + Number(m[2]) : -1
      if (!m || Number(m[2]) > 59 || wake < 240 || wake > 840) throw new Unclear('The time has to be from 04:00 to 14:00, such as 07:15.')
      return { ...d, wake }
    }),
    stop_wake_call: action('Stops the calls in the morning.', {}, (d: Data) => ({ ...d, wake: null })),
    set_view: action('Changes the photograph. The days after go on from there.', { photo: { kind: 'text', about: 'The photograph for today.', needed: true, options: VIEWS } }, (d: Data, { photo }) => ({ ...d, view: shiftTo(thisDay(), photo) })),
    start_over: action('Starts this morning again with everything still to do.', {}, (d: Data) => startOver(d)),
  },
  setup: (d) => ({
    things: stepsOf(d).map((s) => ({ name: s.name, note: s.note, kind: s.kind, this_morning: stateOf(d, s.id), ...(s.until && { leaves: 'tomorrow' }) })),
    streak: streakOn(d).count, best_streak: streakOn(d).best, freezes: streakOn(d).freezes, calls_from: d.wake === null ? null : timeOf(d.wake), days_with_a_dream: (d.dreams ?? []).map((x) => x.day).slice(0, 30), photo_today: view(d),
  }),
  outcome: (d) => {
    const n = left(d).length
    if (complete(d)) return `This morning is done. The streak is ${streakOn(d).count}.`
    return n ? `${n} ${n === 1 ? 'thing is' : 'things are'} still to do this morning.` : 'The routine is empty.'
  },
  lines: (a, b) => {
    const out: Line[] = [], was = stepsOf(a), now = stepsOf(b)
    for (const s of now) {
      const old = was.find((x) => x.id === s.id)
      if (!old) { out.push({ what: 'New', was: '', now: s.name }); continue }
      if (old.name !== s.name) out.push({ what: 'Name', was: old.name, now: s.name })
      if (old.note !== s.note) out.push({ what: `Note under ${s.name}`, was: old.note || 'None', now: s.note || 'None' })
      if (old.until !== s.until) out.push({ what: s.name, was: old.until ? 'Leaves tomorrow' : 'Every morning', now: s.until ? 'Leaves tomorrow' : 'Every morning' })
      if (stateOf(a, s.id) !== stateOf(b, s.id)) out.push({ what: s.name, was: stateOf(a, s.id), now: stateOf(b, s.id) })
    }
    for (const s of was) if (!now.some((x) => x.id === s.id)) out.push({ what: s.name, was: 'Every morning', now: 'Removed' })
    const order = (x: typeof was, y: typeof was) => x.filter((s) => y.some((o) => o.id === s.id)).map((s) => s.id).join()
    if (order(was, now) !== order(now, was)) out.push({ what: 'Order', was: was.map((s) => s.name).join(', '), now: now.map((s) => s.name).join(', ') })
    for (const day of new Set([...(a.dreams ?? []), ...(b.dreams ?? [])].map((x) => x.day))) if (dreamIn(a, day) !== dreamIn(b, day)) out.push({ what: `Dream of ${day}`, was: dreamIn(a, day) || 'None', now: dreamIn(b, day) || 'Gone' })
    if (a.wake !== b.wake) out.push({ what: 'First reminder', was: a.wake === null ? 'Never' : timeOf(a.wake), now: b.wake === null ? 'Never' : timeOf(b.wake) })
    if (view(a) !== view(b)) out.push({ what: 'Photo today', was: view(a), now: view(b) })
    return out
  },
  restore: (before) => () => before,
  shares: 'the things in your morning, how many you did, when you are called and on which days you wrote down a dream, but not the dreams',
}

export const fresh = (d: Data) => JSON.stringify(d) === JSON.stringify(empty)
