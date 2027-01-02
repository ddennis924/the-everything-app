import { expect, it } from 'vitest'
import { make, tryOut, undo } from '../../kit/actions'
import { createStore } from '../../kit/store'
import { rules } from './ai'
import { addClip, addStep, callsFor, CALLS_MOST, clipsOf, complete, dayAfter, dreamOf, empty, finish, keepStep, left, MOST, moveStep, nextClip, removeDream, removeStep, reopen, setDream, startOver, stepsOf, streakOn, thisDay, blowing, levelOf, loudness, RANGE, waveOf, weekOf, type Data } from './core'
import { photoOf, shiftTo, VIEWS } from './photos'
import { GLASS, ORBIT, pick, SCENES } from './scenes'

const DAY = '2027-03-01', NEXT = '2027-03-02'
const all = (d: Data, day: string) => stepsOf(d, day).reduce((x, s) => finish(s.id, day)(x), d)

it('is done only when everything is, and counts that morning once', () => {
  const most = ['t1', 't2', 't3'].reduce((d, id) => finish(id, DAY)(d), empty)
  expect([complete(most, DAY), most.full]).toEqual([false, []])
  const d = finish('t4', DAY)(finish('t4', DAY)(most))
  expect([complete(d, DAY), d.full]).toEqual([true, [DAY]])
  expect(reopen('t1', DAY)(d).full).toEqual([])
  expect(startOver(d, DAY).full).toEqual([])
})
it('starts again on a new day, and remembers the full ones', () => {
  const d = all(empty, DAY)
  expect(left(d, '2027-03-05')).toHaveLength(4)
  expect(all(d, '2027-03-05').full).toEqual([DAY, '2027-03-05'])
})
const days = (from: string, n: number) => Array.from({ length: n }, (_, i) => dayAfter(from, i))
it('counts a streak that today cannot break, and a missed day can', () => {
  const d = { ...empty, full: days(DAY, 3) }
  expect(streakOn(d, '2027-03-03').count).toBe(3)
  expect(streakOn(d, '2027-03-04').count).toBe(3)
  expect(streakOn(d, '2027-03-05')).toMatchObject({ count: 0, best: 3 })
  expect(streakOn(empty, DAY).count).toBe(0)
})
it('earns a freeze each week, holds two, and uses one for a missed day', () => {
  expect(streakOn({ ...empty, full: days(DAY, 6) }, '2027-03-06').freezes).toBe(0)
  const week = { ...empty, full: days(DAY, 7) }
  expect(streakOn(week, '2027-03-07').freezes).toBe(1)
  expect(streakOn(week, '2027-03-09')).toMatchObject({ count: 7, freezes: 0, frozen: ['2027-03-08'] })
  expect(streakOn({ ...week, full: [...week.full, '2027-03-09'] }, '2027-03-09').count).toBe(8)
  expect(streakOn(week, '2027-03-10').count).toBe(0)
  expect(streakOn({ ...empty, full: days(DAY, 30) }, dayAfter(DAY, 29)).freezes).toBe(2)
})
it('shows the week from Monday to Sunday', () => {
  expect(weekOf('2027-03-07')).toEqual(days('2027-03-01', 7))
  expect(weekOf('2027-03-01')).toEqual(days('2027-03-01', 7))
})
it("doesn't let you make this morning shorter", () => {
  const d = removeStep('t3', DAY)(empty)
  expect(stepsOf(d, DAY)).toHaveLength(4)
  expect(stepsOf(d, NEXT).map((s) => s.id)).toEqual(['t1', 't2', 't4'])
  expect(stepsOf(keepStep('t3')(d), NEXT)).toHaveLength(4)
})
it('adds and moves things, up to a number you can keep up', () => {
  const d = addStep({ name: 'Make the bed', note: '', kind: 'do' }, 2, DAY)(empty)
  expect(stepsOf(d, DAY)[1]).toMatchObject({ id: 't5', name: 'Make the bed' })
  expect(stepsOf(moveStep('t5', 1, DAY)(d), DAY)[0].id).toBe('t5')
  const many = Array.from({ length: 20 }).reduce<Data>((x) => addStep({ name: 'More', note: '', kind: 'do' }, undefined, DAY)(x), empty)
  expect(stepsOf(many, DAY)).toHaveLength(MOST)
})
it('opens what the first version saved, with the steps you added yourself', () => {
  const old = { ...empty, steps: [{ id: 's1', name: 'Three slow breaths', note: '', kind: 'breathe' }, { id: 's5', name: 'One thing', note: '', kind: 'choose' }, { id: 's6', name: 'Make the bed', note: '', kind: 'do' }], morning: { day: DAY, done: ['s1'], skipped: [], one: '', oneDone: false } } as Data
  expect(stepsOf(old, DAY).map((s) => s.name)).toEqual([...stepsOf(empty, DAY).map((s) => s.name), 'Make the bed'])
  expect(left(old, DAY)).toHaveLength(5)
})
it('lets a late night belong to the day before', () => {
  expect(thisDay(new Date(2027, 0, 5, 1, 30))).toBe('2027-01-04')
})
it('keeps one dream a day, newest first', () => {
  const d = setDream('A house by the sea', NEXT)(setDream('Flying', DAY)(empty))
  expect(d.dreams.map((x) => x.day)).toEqual([NEXT, DAY])
  expect(dreamOf(setDream('Flying low', DAY)(d), DAY)).toBe('Flying low')
  expect(setDream(' ', DAY)(d).dreams).toHaveLength(1)
})
it('keeps what you said beside what you wrote, and records over what you threw away', () => {
  const said = addClip({ name: 'b.m4a', secs: 40 }, DAY)(addClip({ name: 'a.m4a', secs: 12 }, DAY)(setDream('Flying', DAY)(empty)))
  expect(clipsOf(setDream('', DAY)(said), DAY).map((x) => x.name)).toEqual(['a.m4a', 'b.m4a'])
  expect(nextClip(said, 5)).toBe('dawn-5.m4a')
  const gone = removeDream(DAY)(said)
  expect([gone.dreams, nextClip(gone)]).toEqual([[], 'a.m4a'])
  expect(nextClip(addClip({ name: 'a.m4a', secs: 3 }, NEXT)(gone))).toBe('b.m4a')
})
it('hears a soft voice as well as a loud one, and a quiet room as nothing', () => {
  // Two seconds of the room, then six of talking, with a short pause in every word.
  const hear = (room: number, voice: number) => {
    let range = RANGE, quiet = 0
    const said: number[] = []
    for (let i = 0; i < 160; i++) {
      const heard = loudness(i < 40 || i % 8 === 0 ? room : voice + (i % 5) * 2, range)
      range = heard
      if (i < 40) quiet = heard.level
      else if (i > 60) said.push(heard.level)
    }
    return { quiet, top: Math.max(...said), low: Math.min(...said) }
  }
  for (const [room, voice] of [[-55, -42], [-50, -28], [-42, -18]]) {
    const { quiet, top, low } = hear(room, voice)
    expect(quiet).toBe(0)
    expect(top).toBeGreaterThan(0.5)
    expect(top).toBeLessThanOrEqual(1)
    expect(top - low).toBeGreaterThan(0.4)
  }
  expect(loudness(-160, RANGE).level).toBe(0)
})
it('tells blowing from the room, also when the room is noisy', () => {
  expect(levelOf([1, -1, 1])).toBeCloseTo(0)
  expect(levelOf([])).toBeLessThan(-100)
  for (const room of [-70, -55, -35]) {
    let quiet: number | null = null
    // The moment before and the first breath in, and the microphone starts with silence.
    // You also hear the breath in itself.
    for (let i = 0; i < 46; i++) quiet = blowing(i < 2 ? -120 : room + (i % 3) + (i > 20 ? 12 : 0), quiet, true).quiet
    expect(blowing(room + 2, quiet, false).force).toBe(0)
    // Soft is enough.
    expect(blowing(room + 14, quiet, false).force).toBeGreaterThan(0)
    expect(blowing(Math.min(0, room + 30), quiet, false).force).toBeGreaterThan(0.2)
    // A long breath out doesn't become the new quiet.
    for (let i = 0; i < 80; i++) quiet = blowing(room + 30, quiet, false).quiet
    expect(blowing(room + 30, quiet, false).force).toBeGreaterThan(0.2)
  }
})
it('can draw every breathing game at every moment of a breath', () => {
  for (const { id, looks, draw } of [...SCENES, GLASS, ORBIT]) for (const i of [0, 0.3, 0.84, 1]) for (const o of [0, 0.01, 0.2, 0.5, 0.74, 0.86, 0.99, 1]) for (const [t, w] of [[0, 0], [7.3, 0.35], [61, 1]]) {
    const { d, o: seen = [] } = draw(i, o, t, w)
    expect([id, d.length]).toEqual([id, looks.length])
    expect(seen.length === 0 || seen.length === looks.length).toBe(true)
    for (const x of seen) expect(x).toBeGreaterThanOrEqual(-1e-9)
    for (const path of d) {
      expect(path).not.toMatch(/NaN|Infinity|undefined|e-/)
      if (path) expect(path).toMatch(/^M/)
    }
  }
})
it('gives other games until you had all of them', () => {
  let had: string[] = []
  for (let n = 0; n < 30; n++) {
    const now = pick(3, had).map((x) => x.id)
    expect(new Set(now).size).toBe(3)
    for (const x of now) expect(had.slice(0, 7)).not.toContain(x)
    had = [...now, ...had].slice(0, 12)
  }
})
it('draws a recording of any length with a few bars', () => {
  expect(waveOf([])).toEqual([])
  expect(waveOf([0.5, 1])).toEqual([50, 100])
  const long = waveOf(Array.from({ length: 999 }, (_, i) => (i === 998 ? 1 : 0.2)))
  expect([long.length, long[0], long.at(-1)]).toEqual([40, 20, 100])
})
it('calls until the morning is done, and then not before tomorrow', () => {
  const now = new Date(2027, 2, 1, 7, 10), d = { ...empty, wake: 420 }
  expect(callsFor(empty, now)).toEqual([])
  expect(callsFor(d, now)).toHaveLength(CALLS_MOST - 2)
  const after = callsFor(all(d, DAY), now)
  expect(after).toHaveLength(CALLS_MOST - 5)
  expect(after[0].at).toEqual(new Date(2027, 2, 2, 7, 0))
})
it('has another photo each day, and the one you ask for', () => {
  expect(photoOf(DAY, 0)).not.toBe(photoOf(NEXT, 0))
  for (const name of VIEWS) expect(VIEWS[photoOf(DAY, shiftTo(DAY, name))]).toBe(name)
})
it('can be changed by asking, and undone', () => {
  const store = createStore(empty), apps = { Dawn: { ...rules, store } }
  const steps = [
    { app: 'Dawn', do: 'add_step', with: { name: 'Make the bed', place: 3 } },
    { app: 'Dawn', do: 'mark_step', with: { step: 'water', as: 'done' } },
    { app: 'Dawn', do: 'add_to_dream', with: { text: 'A house by the sea' } },
    { app: 'Dawn', do: 'remove_step', with: { step: 'Breathe' } },
    { app: 'Dawn', do: 'set_wake_call', with: { time: '7:15' } },
  ]
  expect(rules.lines(empty, tryOut(apps, steps).get('Dawn') as Data).map((l) => l.what)).toEqual(['Dream', 'Breathe', 'New', 'Water', `Dream of ${thisDay()}`, 'First reminder'])
  const before = make(apps, steps)
  expect(store.get().wake).toBe(435)
  expect(() => tryOut(apps, [{ app: 'Dawn', do: 'set_wake_call', with: { time: 'seven' } }])).toThrow()
  undo(apps, before)
  expect(store.get()).toEqual(empty)
})
