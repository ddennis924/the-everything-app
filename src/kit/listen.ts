import { AppState } from 'react-native'
import { ears as phone, type Ears } from './ears'
import { tick } from './feel'
import { createStore } from './store'
import { tidied } from './tidy'

// Talking instead of typing. You talk as you would to a person, pauses and all. Nothing goes until you press send, and then it stops listening.

export interface Listening { on: 'off' | 'starting' | 'getting' | 'on' | 'sending'; /** Who it listens for: the box your words go to. */ for: string; /** What was said and not sent yet. */ text: string; problem: string }
export const deaf: Listening = { on: 'off', for: '', text: '', problem: '' }
export const listening = createStore<Listening>(deaf)
/** How loud you are, 0 to 1. Apart from the rest, because it changes ten times a second. */
export const loud = createStore(0)
/** Nobody has said anything for so long that it was forgotten. */
export const FORGOTTEN = 120_000

/** Takes what you said. True when it went, otherwise why not. */
export type Take = (text: string) => true | string

let now = 0, sure = '', maybe = '', send: Take = () => '', lose: (text: string) => void = () => {}, timer: ReturnType<typeof setTimeout> | undefined, sound: Ears = phone, sub: { remove(): void } | null = null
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
  loud.set(() => 0)
  listening.set(({ for: whose }) => ({ ...deaf, for: whose, problem }))
  return left
}

/** Sends what you said, and stops listening. */
export async function sendSaid() {
  const mine = now
  if (listening.get().on === 'sending' || !join(sure, maybe)) return
  // You see and feel at once that it was pressed.
  tick()
  clearTimeout(timer)
  change({ on: 'sending' })
  loud.set(() => 0)
  // The last words get their final form first, but never at the price of losing them.
  await Promise.race([sound.settle().catch(() => {}), new Promise((r) => setTimeout(r, 1000))])
  await new Promise((r) => setTimeout(r, 100))
  if (mine !== now) return
  const text = await tidied(join(sure, maybe), sound.tidy)
  if (mine !== now) return
  stopListening()
  const went = send(text)
  if (went === true) return
  lose(text)
  change({ problem: went })
}
/** What went wrong is over once something went. */
export const calm = () => { if (listening.get().problem) change({ problem: '' }) }
function giveUp(problem = '') {
  const left = stopListening(problem)
  if (left) lose(left)
}
function wait() {
  clearTimeout(timer)
  timer = setTimeout(() => giveUp(), FORGOTTEN)
}

/** Starts listening. `take` gets what you said when you send it. `lost` gets it when it couldn't go, or when listening stops by itself. */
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
        if (final) { sure = join(sure, text); maybe = '' } else maybe = text
        change({ text: join(sure, maybe) })
        if (listening.get().on !== 'sending') wait()
      },
      loud: (n) => {
        if (gone() || listening.get().on === 'sending') return
        // Sound comes in before the speech model is ready, and none of it is lost. So you can talk from here on.
        if (listening.get().on === 'starting') change({ on: 'on' })
        // A quiet voice shows too.
        loud.set(() => Math.sqrt(n))
      },
      getting: () => { if (!gone()) change({ on: 'getting' }) },
      ended: end,
    })
    if (gone()) return
    if (listening.get().on !== 'sending') change({ on: 'on' })
    if (!listening.get().text) wait()
  } catch (e) {
    end((e as Error).message.replace(/^.*?→ Caused by: /s, ''))
  }
}
