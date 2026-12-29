import { AppState } from 'react-native'
import { askable } from '../apps/ask'
import { linesOf, make, readSteps, Unclear, undo, type Line, type Step } from '../kit/actions'
import { done } from '../kit/feel'
import { secrets } from '../kit/secrets'
import { storage } from '../kit/storage'
import { createStore } from '../kit/store'
import { ask as askClaude, checkKey, ClaudeError } from './claude'

const KEY = 'claude.key', PAYMENTS = 'ask.payments'

export interface Turn {
  id: number
  question: string
  answer: string
  problem?: boolean
  steps: Step[]
  /** Set once the changes are made: what they were, and how things were before and after. */
  made?: { lines: Line[]; before: Map<string, unknown>; after: Map<string, unknown> }
  undone?: boolean
}
interface Asking {
  hasKey: boolean
  /** Claude may look at single payments. */ payments: boolean
  /** Newest first. */ turns: Turn[]
  /** The question being worked on. */ busy: { question: string; looking: boolean } | null
}

/** The conversation. It is kept until the app closes, and never saved. */
export const asking = createStore<Asking>({ hasKey: Boolean(secrets.get(KEY)), payments: storage.get(PAYMENTS) === 'yes', turns: [], busy: null })
let history: Parameters<typeof askClaude>[0]['history'] = []
let stopper: AbortController | null = null
let count = 0

const add = (turn: Omit<Turn, 'id'>) => asking.set((s) => ({ ...s, busy: null, turns: [{ ...turn, id: ++count }, ...s.turns] }))
const change = (id: number, part: Partial<Turn>) => asking.set((s) => ({ ...s, turns: s.turns.map((t) => (t.id === id ? { ...t, ...part } : t)) }))

/** Shows changes that came from somewhere else, such as the Claude app. False when there are none in the text. */
export function show(text: string, question: string): boolean {
  const steps = readSteps(text)
  if (!steps) return false
  // The words around the changes are the answer.
  const said = text.replace(/```[\s\S]*?```/g, '').replace(/^\s*\{[\s\S]*\}\s*$/, '').trim()
  add({ question, answer: said, steps })
  return true
}

/** Makes changes that were already accepted in the Claude app, and lists them here with an Undo. */
export function arrived(steps: Step[]) {
  for (const step of steps) {
    const { lines, problem } = preview([step], true)
    if (problem) add({ question: 'From the Claude app', answer: `One change no longer fit, so it was left out. ${problem}`, problem: true, steps: [] })
    if (!lines.length) continue
    add({ question: 'From the Claude app', answer: '', steps: [step] })
    accept(asking.get().turns[0])
  }
}

/** What became of the last suggestion, so Claude doesn't have to guess. */
function since(last: Turn | undefined): string | undefined {
  if (!last?.steps.length) return undefined
  return last.undone ? 'The person undid the last changes.' : last.made ? 'The person accepted the last changes.' : 'The person has not accepted the last changes, so they are not in the setup.'
}

export async function send(question: string) {
  const text = question.trim(), key = secrets.get(KEY)
  if (!text || asking.get().busy) return
  if (show(text, "From Claude's answer") || !key) return
  const { turns, payments } = asking.get()
  stopper = new AbortController()
  asking.set((s) => ({ ...s, busy: { question: text, looking: false } }))
  try {
    const reply = await askClaude({
      key, apps: askable, history, text, note: since(turns.find((t) => !t.problem)), payments, signal: stopper.signal,
      onLook: () => asking.set((s) => (s.busy ? { ...s, busy: { ...s.busy, looking: true } } : s)),
    })
    history = reply.history
    add({ question: text, answer: reply.text, steps: reply.steps })
  } catch (e) {
    if (stopper?.signal.aborted) return asking.set((s) => ({ ...s, busy: null }))
    add({ question: text, answer: e instanceof ClaudeError ? e.message : 'Something went wrong. Try again.', problem: true, steps: [] })
  }
}
export const stop = () => stopper?.abort()

/** What a suggestion would change right now, or why it no longer can. */
export function preview(steps: Step[], exact = false): { lines: Line[]; problem: string } {
  try {
    return { lines: linesOf(askable, steps, exact), problem: '' }
  } catch (e) {
    return { lines: [], problem: e instanceof Unclear ? e.message : 'These changes no longer fit your setup.' }
  }
}
export function accept({ id, steps }: Turn) {
  const { lines, problem } = preview(steps)
  if (problem || !lines.length) return
  const before = make(askable, steps)
  change(id, { made: { lines, before, after: new Map([...before.keys()].map((name) => [name, askable[name].store.get()])) } })
  done()
}
/** Only while nothing else was changed since, so Undo never takes back more than it says. */
export const canUndo = ({ made, undone }: Turn) => Boolean(made) && !undone && [...made!.after].every(([name, d]) => !askable[name].lines(d, askable[name].store.get()).length)
export function takeBack(turn: Turn) {
  if (!canUndo(turn)) return
  undo(askable, turn.made!.before)
  change(turn.id, { undone: true })
}

export function startOver() {
  stop()
  history = []
  asking.set((s) => ({ ...s, turns: [], busy: null }))
}
export async function saveKey(key: string) {
  await checkKey(key)
  secrets.set(KEY, key)
  asking.set((s) => ({ ...s, hasKey: true }))
}
export async function forgetKey() {
  startOver()
  await secrets.remove(KEY)
  asking.set((s) => ({ ...s, hasKey: false }))
}
export function setPayments(payments: boolean) {
  storage.set(PAYMENTS, payments ? 'yes' : 'no')
  // A conversation keeps the tools it began with, so this starts a new one.
  if (payments !== asking.get().payments) startOver()
  asking.set((s) => ({ ...s, payments }))
}

// A request can't finish while iOS has the app asleep, so it ends cleanly instead of hanging.
AppState.addEventListener('change', (state) => {
  if (state === 'background') stop()
})
