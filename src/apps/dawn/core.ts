import { today } from '../../kit/date'

/** `breathe` leads three slow breaths. `drink` is a glass you tap when it is empty. `dream` wants words. `orbit` shows the faces from Orbit. `do` is held when it is done. */
export const KINDS = ['do', 'breathe', 'drink', 'dream', 'orbit'] as const
export type Kind = (typeof KINDS)[number]
export interface Step { id: string; name: string; note: string; kind: Kind; /** Taken out: the last day it still counts. */ until?: string }
/** What you did this morning. A new day starts with an empty one. */
export interface Morning { day: string; done: string[] }
/** Something you said. `name` is its file on the phone. */
export interface Clip { name: string; secs: number; /** How loud it was from start to end, 0 to 100, for the drawing. */ wave?: number[] }
export interface Dream { day: string; text: string; clips?: Clip[] }
/** Everything the app remembers. */
export interface Data {
  /** Your things. Null until you change them, and then the first four count. */ things: Step[] | null
  /** From the first version, which had other steps. Only the ones you added yourself are still used. */ steps: { id: string; name: string; note: string; kind: string }[]
  morning: Morning
  /** The days you did everything. The streak is worked out from these. */ full: string[]
  dreams: Dream[]
  /** Files of dreams you threw away. The next recordings go over them. */ spare: string[]
  /** When to start calling you, in minutes after midnight. Null for never. */ wake: number | null
  /** The breathing games you had last, the newest first, so the next ones are others. */ played?: string[]
  /** How many photos you went on by hand. Each day has the next one by itself. */ view: number
}

/** So many mornings in a row earn a freeze, and you can hold two. */
export const WEEK = 7
const HOLDS = 2
/** More than this is a morning nobody keeps up. */
export const MOST = 8
/** The dream comes first, because it fades first. */
const START: Step[] = [
  { id: 't1', name: 'Dream', note: '', kind: 'dream' },
  { id: 't2', name: 'Breathe', note: '', kind: 'breathe' },
  { id: 't3', name: 'Water', note: '', kind: 'drink' },
  { id: 't4', name: 'Orbit', note: '', kind: 'orbit' },
]
/** What the first four were called before. They may be saved like that. */
const RENAMED: Record<string, string> = { 'The dream': 'Dream', "Last night's dream": 'Dream', 'A glass of water': 'Water', 'Drink a glass of water': 'Water', 'Orbit for last night': 'Orbit', 'Fill in Orbit': 'Orbit' }
export const empty: Data = { things: null, steps: [], morning: { day: '', done: [] }, full: [], dreams: [], spare: [], wake: null, view: 0 }

/** A late night still belongs to the day before, so a finished morning stays finished until four. */
export const thisDay = (now = new Date()) => (now.getHours() < 4 ? today(new Date(now.getTime() - 4 * 3600_000)) : today(now))

const OLD = ['s1', 's2', 's3', 's4', 's5']
const all = (d: Data): Step[] => d.things?.map((s) => (Object.hasOwn(RENAMED, s.name) ? { ...s, name: RENAMED[s.name] } : s)) ?? [...START, ...(d.steps ?? []).filter((s) => !OLD.includes(s.id) && s.kind !== 'choose').map((s): Step => ({ id: s.id, name: s.name, note: s.note, kind: s.kind === 'breathe' ? 'breathe' : 'do' }))]
/** What counts on a day. Something you took out still counts that same day. */
export const stepsOf = (d: Data, day = thisDay()) => all(d).filter((s) => !s.until || s.until >= day)
export const doneOn = (d: Data, day = thisDay()) => (d.morning.day === day ? d.morning.done : [])
export const left = (d: Data, day = thisDay()) => stepsOf(d, day).filter((s) => !doneOn(d, day).includes(s.id))
export const complete = (d: Data, day = thisDay()) => stepsOf(d, day).length > 0 && !left(d, day).length

export const dayAfter = (day: string, n = 1) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
export interface Streak { /** Full mornings in a row. */ count: number; best: number; /** What saves you when you miss one. */ freezes: number; /** The days one was used. */ frozen: string[] }
/** Worked out from the full mornings alone. Today never breaks it, because it isn't over yet. */
export function streakOn(d: Data, day = thisDay()): Streak {
  const full = new Set(d.full.filter((x) => x <= day)), out: Streak = { count: 0, best: 0, freezes: 0, frozen: [] }
  if (!full.size) return out
  for (let x = [...full].sort()[0]; x <= day; x = dayAfter(x)) {
    if (full.has(x)) {
      out.count++
      out.best = Math.max(out.best, out.count)
      if (out.count % WEEK === 0) out.freezes = Math.min(HOLDS, out.freezes + 1)
    } else if (x < day && out.count) {
      if (out.freezes) { out.freezes--; out.frozen.push(x) } else out.count = 0
    }
  }
  return out
}
/** Monday to Sunday, around this day. */
export const weekOf = (day: string) => {
  const back = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7
  return Array.from({ length: 7 }, (_, i) => dayAfter(day, i - back))
}

/** Keeps the days you did everything in step with this morning. */
function count(d: Data, day: string): Data {
  const others = d.full.filter((x) => x !== day)
  return { ...d, full: complete(d, day) ? [...others, day] : others }
}
export const finish = (id: string, day = thisDay()) => (d: Data) => count({ ...d, morning: { day, done: [...doneOn(d, day).filter((x) => x !== id), id] } }, day)
export const reopen = (id: string, day = thisDay()) => (d: Data) => count({ ...d, morning: { day, done: doneOn(d, day).filter((x) => x !== id) } }, day)
export const startOver = (d: Data, day = thisDay()) => count({ ...d, morning: { day, done: [] } }, day)

/** Without `place`, it goes last. Places count from 1. */
export const addStep = (step: Pick<Step, 'name' | 'note' | 'kind'>, place?: number, day = thisDay()) => (d: Data): Data => {
  const now = stepsOf(d, day), id = `t${Math.max(0, ...all(d).map((s) => Number(s.id.slice(1)) || 0)) + 1}`
  if (now.length >= MOST) return d
  const at = place === undefined ? now.length : Math.max(0, Math.min(now.length, place - 1))
  return { ...d, things: [...now.slice(0, at), { ...step, id }, ...now.slice(at)] }
}
export const editStep = (id: string, to: Partial<Pick<Step, 'name' | 'note'>>) => (d: Data): Data => ({ ...d, things: all(d).map((s) => (s.id === id ? { ...s, ...to } : s)) })
/** It leaves tomorrow. This morning can't be made shorter to get out of it. */
export const removeStep = (id: string, day = thisDay()) => (d: Data): Data => ({ ...d, things: all(d).map((s) => (s.id === id ? { ...s, until: day } : s)) })
export const keepStep = (id: string) => (d: Data): Data => ({ ...d, things: all(d).map((s) => { const { until, ...rest } = s; return s.id === id && until ? rest : s }) })
export const moveStep = (id: string, place: number, day = thisDay()) => (d: Data): Data => {
  const now = stepsOf(d, day), step = now.find((s) => s.id === id)
  if (!step) return d
  const rest = now.filter((s) => s !== step), at = Math.max(0, Math.min(rest.length, place - 1))
  return { ...d, things: [...rest.slice(0, at), step, ...rest.slice(at)] }
}

export const dreamOf = (d: Data, day = thisDay()) => (d.dreams ?? []).find((x) => x.day === day)?.text ?? ''
export const clipsOf = (d: Data, day = thisDay()) => (d.dreams ?? []).find((x) => x.day === day)?.clips ?? []
/** Newest first. With nothing written and nothing said, it is gone. */
const put = (d: Data, day: string, to: Partial<Dream>): Data => {
  const clips = to.clips ?? clipsOf(d, day), now: Dream = { day, text: to.text ?? dreamOf(d, day), ...(clips.length && { clips }) }
  return { ...d, dreams: [...(now.text.trim() || clips.length ? [now] : []), ...(d.dreams ?? []).filter((x) => x.day !== day)].sort((a, b) => (a.day < b.day ? 1 : -1)) }
}
export const setDream = (text: string, day = thisDay()) => (d: Data) => put(d, day, { text })
/** The quietest and loudest it has heard lately, in decibels. */
export interface Range { low: number; high: number }
export const RANGE: Range = { low: -50, high: -22 }
/** How loud you are, 0 to 1, next to how loud it is around you. So a whisper in a silent room moves as much as a voice by an open window. Called 20 times a second. */
export function loudness(db: number, { low, high }: Range): Range & { level: number } {
  const heard = Math.min(0, Math.max(-60, db))
  const l = Math.min(-38, Math.min(heard, low + 0.1)), h = Math.max(heard, high - 0.05, l + 22)
  // The first few decibels are only the room.
  return { low: l, high: h, level: Math.max(0, (heard - l - 5) / (h - l - 5)) }
}
/** How loud a moment of sound is, in decibels. */
export const levelOf = (sound: ArrayLike<number>) => {
  let sum = 0
  for (let i = 0; i < sound.length; i++) sum += sound[i] * sound[i]
  return 10 * Math.log10(sum / Math.max(1, sound.length) + 1e-12)
}
/** Whether you blow, and how hard, 0 to 1. It gets to know the room while you breathe in (`learn`), and then blowing is what is clearly louder. Called 10 times a second. */
export function blowing(db: number, quiet: number | null, learn: boolean) {
  // No room is this quiet. It is a microphone that isn't awake yet.
  if (db < -100) return { quiet, force: 0 }
  // The first thing it hears is the room. After that it rises slowly, so a loud breath in doesn't count as the room.
  const room = Math.max(-75, Math.min(db, quiet === null ? db : quiet + (learn ? 0.1 : 0)))
  return { quiet: room, force: Math.min(1, Math.max(0, (db - Math.max(room + 6, -62)) / 16)) }
}
const BARS = 40
/** A whole recording as a few bars. Each is the loudest moment of its part. */
export const waveOf = (levels: number[]): number[] => Array.from({ length: Math.min(BARS, levels.length) }, (_, i, n = Math.min(BARS, levels.length)) => Math.round(100 * Math.max(...levels.slice(Math.floor((i * levels.length) / n), Math.floor(((i + 1) * levels.length) / n)))))
/** The file for the next recording. */
export const nextClip = (d: Data, now = Date.now()) => d.spare?.[0] ?? `dawn-${now}.m4a`
export const addClip = (clip: Clip, day = thisDay()) => (d: Data) => put({ ...d, spare: (d.spare ?? []).filter((x) => x !== clip.name) }, day, { clips: [...clipsOf(d, day), clip] })
export const removeDream = (day: string) => (d: Data) => put({ ...d, spare: [...(d.spare ?? []), ...clipsOf(d, day).map((c) => c.name)] }, day, { text: '', clips: [] })

const two = (n: number) => String(n).padStart(2, '0')
export const timeOf = (wake: number) => `${two(Math.floor(wake / 60))}:${two(wake % 60)}`

export interface Call { at: Date; body: string }
/** How many minutes after waking, and what it says. */
const CALLS: [number, string][] = [
  [0, 'Morning routine'],
  [8, 'Not done yet'],
  [20, 'Still not done'],
  [40, 'Keep your streak'],
  [70, 'Last reminder'],
]
const DAYS = 5
export const CALLS_MOST = CALLS.length * DAYS
/** Every call for the days ahead. None for a morning that is done. */
export function callsFor(d: Data, now = new Date()): Call[] {
  const wake = d.wake
  if (wake === null) return []
  return Array.from({ length: DAYS }, (_, i) => i).flatMap((i) => CALLS.map(([after, body]): Call => ({ at: new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, 0, wake + after), body })))
    .filter((c) => c.at > now && !(complete(d, thisDay(now)) && thisDay(c.at) === thisDay(now)))
}
