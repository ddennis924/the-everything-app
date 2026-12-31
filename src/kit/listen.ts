import { AppState } from 'react-native'
import { ears as phone, type Ears } from './ears'
import { tick } from './feel'
import { createStore } from './store'

// Talking instead of typing. You talk as you would to a person, pauses and all. When you're done it goes by itself, and it keeps listening for what comes next.

export interface Listening { on: 'off' | 'starting' | 'getting' | 'on'; /** Who it listens for: the box your words go to. */ for: string; /** What was said and not sent yet. */ text: string; /** How many things you said went. */ sent: number; problem: string }
export const deaf: Listening = { on: 'off', for: '', text: '', sent: 0, problem: '' }
export const listening = createStore<Listening>(deaf)
/** How loud you are, 0 to 1. Apart from the rest, because it changes ten times a second. */
export const loud = createStore(0)
/** How long you can think before it counts as done. */
export const PAUSE = 3000
/** Nobody has said anything for so long that it was forgotten. */
export const FORGOTTEN = 120_000

/** Takes what you said. True when it went, otherwise why not. */
export type Take = (text: string) => true | string

let now = 0, sure = '', maybe = '', early = 0, heard = 0, send: Take = () => '', lose: (text: string) => void = () => {}, timer: ReturnType<typeof setTimeout> | undefined, sound: Ears = phone, sub: { remove(): void } | null = null, going = false
const join = (a: string, b: string) => [a.trim(), b.trim()].filter(Boolean).join(' ')
const change = (c: Partial<Listening>) => listening.set((l) => ({ ...l, ...c }))

/** Stops, and gives back what wasn't sent. */
export function stopListening(problem = ''): string {
  if (listening.get().on === 'off') return ''
  const left = join(sure, maybe)
  now++
  clearTimeout(timer)
  sub?.remove()
  sub = null
  sound.stop()
  sure = maybe = ''
  early = 0
  going = false
  loud.set(() => 0)
  listening.set(({ for: whose }) => ({ ...deaf, for: whose, problem }))
  return left
}

/** Sends what you said now, without waiting for the pause. */
export async function sendSaid() {
  const mine = now
  if (going || !join(sure, maybe)) return
  going = true
  clearTimeout(timer)
  // The last words get their final form first, but never at the price of losing them.
  await Promise.race([sound.settle().catch(() => {}), new Promise((r) => setTimeout(r, 1500))])
  await new Promise((r) => setTimeout(r, 120))
  if (mine !== now) return
  going = false
  // What is still not sure belongs to the next thing you say, unless it is all there is. Its final form comes later, and by then it was said.
  const text = sure.trim() || maybe.trim()
  if (sure.trim()) sure = ''
  else { early += words(text).length; maybe = '' }
  const went = send(text)
  if (mine !== now) return
  if (went !== true) {
    sure = join(text, sure)
    // It tries again by itself, but not all day.
    if (Date.now() - heard > FORGOTTEN) return giveUp(went)
  } else tick()
  listening.set((l) => ({ ...l, text: join(sure, maybe), sent: l.sent + (went === true ? 1 : 0), problem: went === true ? '' : went }))
  wait()
}
const words = (t: string) => t.trim().split(/\s+/).filter(Boolean)
/** Without the words that were already sent. */
const fresh = (t: string) => words(t).slice(early).join(' ')
function giveUp(problem = '') {
  const left = stopListening(problem)
  if (left) lose(left)
}
function wait() {
  clearTimeout(timer)
  timer = join(sure, maybe) ? setTimeout(() => void sendSaid(), PAUSE) : setTimeout(() => giveUp(), FORGOTTEN)
}

/** Starts listening. `take` gets each thing you say. `lost` gets what was said and not sent when it stops by itself. */
export async function listen(whose: string, take: Take, lost: (text: string) => void, with_: Ears = phone) {
  giveUp()
  const mine = ++now, gone = () => mine !== now, end = (problem?: string) => { if (!gone()) giveUp(problem) }
  sound = with_
  send = take
  lose = lost
  listening.set(() => ({ ...deaf, for: whose, on: 'starting' }))
  try {
    if (!(await sound.allowed())) throw new Error('Allow the microphone in Settings, under Everything, so Claude can hear you.')
    if (gone()) return
    // The microphone stops when you leave the app.
    sub = AppState.addEventListener('change', (s) => { if (s === 'background') end() })
    await sound.start({
      words: (text, final) => {
        if (gone()) return
        if (final) { sure = join(sure, fresh(text)); maybe = ''; early = 0 } else maybe = fresh(text)
        const all = join(sure, maybe)
        if (all === listening.get().text) return
        heard = Date.now()
        change({ text: all, problem: '' })
        if (!going) wait()
      },
      loud: (n) => { if (!gone()) loud.set(() => n) },
      getting: () => { if (!gone()) change({ on: 'getting' }) },
      ended: end,
    })
    if (gone()) return
    change({ on: 'on' })
    if (!listening.get().text) wait()
  } catch (e) {
    end((e as Error).message.replace(/^.*?→ Caused by: /s, ''))
  }
}
