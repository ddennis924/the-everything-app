// The rules of a bingo card, with no screens in them, so tests and the server can run them.

/** One goal on the card. Without words it is an empty spot. */
export interface Square {
  id: string
  text: string
  /** How many times it takes. 1 is a plain "done or not". */ target: number
  count: number
  /** The day it was finished. */ on: string | null
  /** Counts from the start, like the middle of a real bingo card. */ free: boolean
}
/** One year. Its squares go row by row, and there are always 9, 16 or 25. */
export interface Card { year: number; squares: Square[] }
export interface Data { cards: Card[]; /** Made-up goals, to look around. */ example: boolean }

export const SIZES = [3, 4, 5] as const
export const LONGEST = 60, MOST = 25
/** How an empty spot and the free square are written in a list of goals. */
export const EMPTY = '(empty)', FREE = '(free)'
export const emptyData = (): Data => ({ cards: [], example: false })

export const sizeOf = (c: Card) => Math.sqrt(c.squares.length)
export const isDone = (s: Square) => s.free || (s.text !== '' && s.count >= s.target)
export const nameOf = (s: Square) => s.text || (s.free ? 'Free' : '')

const steps = (n: number) => Array.from({ length: n }, (_, i) => i)
/** Every line that could be finished, as places on the card: rows, columns and the two diagonals. */
export const linesFor = (size: number): number[][] => [
  ...steps(size).map((r) => steps(size).map((c) => r * size + c)),
  ...steps(size).map((c) => steps(size).map((r) => r * size + c)),
  steps(size).map((i) => i * size + i),
  steps(size).map((i) => i * size + size - 1 - i),
]
export const finished = (c: Card) => linesFor(sizeOf(c)).filter((line) => line.every((i) => isDone(c.squares[i])))
/** Squares that would finish a line by themselves, the ones that finish most first. */
export function oneAway(c: Card): Square[] {
  const hits = new Map<number, number>()
  for (const line of linesFor(sizeOf(c))) {
    const open = line.filter((i) => !isDone(c.squares[i]))
    if (open.length === 1 && c.squares[open[0]].text) hits.set(open[0], (hits.get(open[0]) ?? 0) + 1)
  }
  return [...hits].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([i]) => c.squares[i])
}
export const goals = (c: Card) => c.squares.filter((s) => s.text && !s.free)

const blank = (id: string): Square => ({ id, text: '', target: 1, count: 0, on: null, free: false })
/** From October on, a new card is for the year ahead. */
export const nextYear = (day: string) => Number(day.slice(0, 4)) + (day.slice(5, 7) >= '10' ? 1 : 0)
/** The card you mean when you don't say which: this year's, or else the first one still to come, or else the latest. */
export function current(d: Data, day: string): Card | undefined {
  const year = Number(day.slice(0, 4)), sorted = [...d.cards].sort((a, b) => a.year - b.year)
  return sorted.find((c) => c.year >= year) ?? sorted.at(-1)
}

/** A card as a list of goals, one on each line. Open spots at the end go without saying. */
export const asList = (c: Card) => c.squares.slice(0, c.squares.findLastIndex((s) => nameOf(s)) + 1).map((s) => (s.free ? FREE : s.text || EMPTY))
export const tidy = (text: string) => text.replace(/\s+/g, ' ').trim()
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()
export const smallest = (goals: number) => SIZES.find((n) => goals <= n * n) ?? 5

/** What is wrong with a list of goals, or nothing. */
export function listProblem(list: string[]): string {
  const lines = list.map(tidy).filter(Boolean), names = lines.filter((l) => !same(l, EMPTY) && !same(l, FREE))
  if (!names.length) return 'Write at least one goal.'
  if (lines.length > MOST) return `A card has room for ${MOST} squares, and this is ${lines.length}.`
  if (lines.filter((l) => same(l, FREE)).length > 1) return 'A card has one free square at most.'
  const long = names.find((l) => l.length > LONGEST)
  if (long) return `“${long.slice(0, 30)}…” is too long for a square. Keep it under ${LONGEST} letters.`
  const twice = names.find((l, i) => names.findIndex((m) => same(l, m)) !== i)
  return twice ? `“${twice}” is there twice.` : ''
}

/** Makes a card from a list, or changes one. Goals that were on it keep their ink. */
export function fromList(year: number, list: string[], old: Card | undefined, wanted: number | undefined, newId: () => string): Card {
  const lines = list.map(tidy).filter(Boolean), size = Math.max(smallest(lines.length), wanted ?? 0)
  // One short of a full card with a middle leaves the middle free, as on a real one.
  if (!old && size % 2 && lines.length === size * size - 1 && !lines.some((l) => same(l, FREE))) lines.splice((size * size - 1) / 2, 0, FREE)
  const squares = steps(size * size).map((i): Square => {
    const text = lines[i] ?? EMPTY
    if (same(text, FREE)) return old?.squares.find((s) => s.free) ?? { ...blank(newId()), free: true }
    if (same(text, EMPTY)) return blank(newId())
    const was = old?.squares.find((s) => !s.free && same(s.text, text))
    return was ? { ...was, text } : { ...blank(newId()), text }
  })
  return { year, squares }
}

export const putCard = (card: Card) => (d: Data): Data => ({ example: false, cards: [...(d.example ? [] : d.cards.filter((c) => c.year !== card.year)), card].sort((a, b) => a.year - b.year) })
export const dropCard = (year: number) => (d: Data): Data => ({ ...d, cards: d.cards.filter((c) => c.year !== year) })
const change = (id: string, with_: (s: Square) => Square) => (d: Data): Data => ({ ...d, cards: d.cards.map((c) => (c.squares.some((s) => s.id === id) ? { ...c, squares: c.squares.map((s) => (s.id === id ? with_(s) : s)) } : c)) })

/** What is wrong with a square, or nothing. */
export function squareProblem(s: Square, card: Card): string {
  if (!s.text && !s.free) return 'Write what the goal is.'
  if (s.text.length > LONGEST) return `Keep it under ${LONGEST} letters, so it fits in the square.`
  if (s.text && card.squares.some((x) => x.id !== s.id && same(x.text, s.text))) return `“${s.text}” is already on this card.`
  if (s.free && card.squares.some((x) => x.id !== s.id && x.free)) return 'This card already has a free square.'
  if (!(s.target >= 1) || !Number.isInteger(s.target)) return 'Count up to a whole number, 1 or more.'
  return ''
}
/** Saves a square, and keeps the day it was finished in step with its count. */
export const saveSquare = (s: Square, day: string) => change(s.id, () => {
  const count = Math.max(0, s.count), full = !s.free && s.text !== '' && count >= s.target
  return { ...s, count: s.free ? 0 : count, target: s.free ? 1 : s.target, on: full ? (s.on ?? day) : null }
})
export const clearSquare = (id: string) => change(id, () => blank(id))
/** One tap on the card: one more, up to what it takes. */
export const daub = (s: Square, day: string) => saveSquare({ ...s, count: Math.min(s.target, Math.floor(s.count) + 1) }, day)
/** Puts two squares in each other's place. */
export const swap = (a: string, b: string) => (d: Data): Data => ({ ...d, cards: d.cards.map((c) => {
  const i = c.squares.findIndex((s) => s.id === a), j = c.squares.findIndex((s) => s.id === b)
  if (i < 0 || j < 0) return c
  const squares = [...c.squares]
  ;[squares[i], squares[j]] = [squares[j], squares[i]]
  return { ...c, squares }
}) })
