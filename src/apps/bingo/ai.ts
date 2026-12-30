import { action, find, Unclear, type AppRules, type Line } from '../../kit/actions'
import { today } from '../../kit/date'
import { newId, plural } from '../../kit/text'
import { asList, clearSquare, current, dropCard, EMPTY, finished, FREE, fromList, goals, isDone, listProblem, nameOf, oneAway, putCard, saveSquare, sizeOf, squareProblem, swap, tidy, type Card, type Data, type Square } from './core/card'

// Bingo for an AI, in the app or on a server: what it can see, and every change it can make. All of it goes through the same rules as the screens.

const right = (problem: string) => {
  if (problem) throw new Unclear(problem)
}
type Spot = { id: string; name: string; square: Square; card: Card }
/** Every square with words on it. Those of another year have the year in their name. */
const spots = (d: Data): Spot[] => {
  const now = current(d, today())
  return d.cards.flatMap((card) => card.squares.filter((s) => nameOf(s)).map((square) => ({ id: square.id, name: nameOf(square) + (card === now ? '' : ` (${card.year})`), square, card })))
}
const cardOf = (d: Data, year: number | undefined): Card => {
  const card = year === undefined ? current(d, today()) : d.cards.find((c) => c.year === year)
  if (!card) throw new Unclear(year === undefined ? 'There is no card yet. Make one first.' : `There is no card for ${year}.`)
  return card
}
const isDay = (text: string) => /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text)) && new Date(text).toISOString().startsWith(text)
const YEAR = { kind: 'number', whole: true, min: 2000, max: 2100 } as const
const SQUARE = { kind: 'text', of: spots, about: 'The square, by its words.', needed: true } as const

const actions: AppRules<Data>['actions'] = {
  save_card: action('Makes the card for a year from a list of goals, or replaces the list of one. Goals that stay on it, in the same words, keep their progress. Use save_square to change a single square.', {
    year: { ...YEAR, about: 'Which year the card is for.', needed: true },
    goals: { kind: 'list', about: `The goals in order, row by row, at most 25 of up to 60 letters. "${EMPTY}" leaves a spot open and "${FREE}" makes the free square. A new card with 8 or 24 goals gets a free middle by itself.`, needed: true },
    size: { kind: 'number', whole: true, min: 3, max: 5, about: 'Squares in a row: 3, 4 or 5. Leave it out for the smallest that fits.' },
  }, (d: Data, v) => {
    right(listProblem(v.goals))
    const card = fromList(v.year, v.goals, d.example ? undefined : d.cards.find((c) => c.year === v.year), v.size, newId)
    if (v.size && sizeOf(card) !== v.size) throw new Unclear(`${plural(v.goals.length, 'square')} won't fit on a card of ${v.size} by ${v.size}.`)
    return putCard(card)(d)
  }),

  delete_card: action('Deletes the whole card of a year, with its progress.', { year: { ...YEAR, about: 'Which year.', needed: true } }, (d: Data, v) => dropCard(cardOf(d, v.year).year)(d)),

  save_square: action('Changes one square: its words, how high it counts, or whether it is the free one. Or puts a new goal in an open spot.', {
    square: { ...SQUARE, needed: false, about: 'The square to change, by its words. Leave it out to fill an open spot.' },
    year: { ...YEAR, about: 'For a new goal: which card it goes on. Leave it out for the one in use.' },
    place: { kind: 'number', whole: true, min: 1, max: 25, about: 'For a new goal: which open spot, counted row by row from 1. Leave it out for the first one.' },
    text: { kind: 'text', about: 'What it says, short enough for a small square. Needed for a new goal.' },
    count_to: { kind: 'number', whole: true, min: 1, max: 1e6, about: 'How many times it takes, such as 12 for "Read 12 books". 1 is done or not.' },
    free: { kind: 'yes', about: 'It counts from the start, as the middle of a real card.' },
  }, (d: Data, v) => {
    let card: Card, s: Square | undefined
    if (v.square !== undefined) {
      if (v.year !== undefined || v.place !== undefined) throw new Unclear('The year and the place are only for a new goal. Use swap_squares to move one.')
      ;({ card, square: s } = find(spots(d), v.square, 'square'))
    } else {
      card = cardOf(d, v.year)
      s = v.place === undefined ? card.squares.find((x) => !nameOf(x)) : card.squares[v.place - 1]
      if (!s) throw new Unclear(v.place === undefined ? 'Every spot on this card is taken. Say which square to change.' : `This card has ${card.squares.length} spots.`)
      if (nameOf(s)) throw new Unclear(`“${nameOf(s)}” is in that spot. Say which square to change.`)
    }
    const next: Square = { ...s, text: v.text === undefined ? s.text : tidy(v.text), target: v.count_to ?? s.target, free: v.free ?? s.free }
    if (next.free && v.count_to !== undefined && v.count_to > 1) throw new Unclear("The free square doesn't count up.")
    right(squareProblem(next, card))
    return saveSquare(next, today())(d)
  }),

  clear_square: action('Takes a goal off the card and leaves its spot open.', { square: SQUARE }, (d: Data, v) => clearSquare(find(spots(d), v.square, 'square').id)(d)),

  swap_squares: action('Puts two squares in each other\'s place on the card.', { square: SQUARE, with: { ...SQUARE, about: 'The square to trade places with.' } }, (d: Data, v) => {
    const a = find(spots(d), v.square, 'square'), b = find(spots(d), v.with, 'square')
    if (a.card !== b.card) throw new Unclear('Those are on different cards.')
    if (a.id === b.id) throw new Unclear('Those are the same square.')
    return swap(a.id, b.id)(d)
  }),

  mark_square: action('Records progress on a goal: done, not done, or how far along it is. Give one of done, count or add.', {
    square: SQUARE,
    done: { kind: 'yes', about: 'True finishes it. False takes all its progress off.' },
    count: { kind: 'number', max: 1e6, about: 'How far along it is in all.' },
    add: { kind: 'number', min: -1e6, max: 1e6, about: 'How much to add to what is there.' },
    on: { kind: 'text', about: 'The day it was finished, as YYYY-MM-DD. Leave it out for today. It can also correct the day of a finished one.' },
  }, (d: Data, v) => {
    const { square: s } = find(spots(d), v.square, 'square'), given = [v.done, v.count, v.add].filter((x) => x !== undefined).length
    if (s.free) throw new Unclear('The free square always counts.')
    if (given > 1 || (!given && v.on === undefined)) throw new Unclear('Give one of done, count or add.')
    if (v.on !== undefined && (!isDay(v.on) || v.on > today())) throw new Unclear('"on" has to be a day that has been, like 2027-03-14.')
    const count = v.done === undefined ? (v.count ?? s.count + (v.add ?? 0)) : v.done ? Math.max(s.count, s.target) : 0
    if (v.on !== undefined && count < s.target) throw new Unclear("It isn't finished yet, so it has no day.")
    return saveSquare({ ...s, count, on: v.on ?? s.on }, today())(d)
  }),
}

const far = (s: Square) => (s.free ? 'Free square' : s.target === 1 ? (isDone(s) ? 'Done' : 'Not done') : `${s.count.toLocaleString('en-US')} of ${s.target.toLocaleString('en-US')}`)

/** Everything that differs, worked out from the two versions themselves. */
function lines(a: Data, b: Data): Line[] {
  const out: Line[] = [], put = (what: string, was: string, now: string) => void (was !== now && out.push({ what, was, now }))
  const old = a.example === b.example ? a.cards : [] // The example goes when your own card comes.
  if (a.example && !b.example) out.push({ what: 'The example card', was: 'Shown', now: 'Gone' })
  for (const year of [...new Set([...old, ...b.cards].map((c) => c.year))].sort()) {
    const was = old.find((c) => c.year === year), now = b.cards.find((c) => c.year === year), kind = (c: Card) => `${sizeOf(c)} by ${sizeOf(c)}, ${plural(goals(c).length, 'goal')}`
    if (!now) out.push({ what: `Card for ${year}`, was: kind(was!), now: 'Deleted' })
    else if (!was) out.push({ what: `Card for ${year}`, was: '', now: `New, ${kind(now)}: ${goals(now).map((s) => s.text).join(', ')}` })
    if (!was || !now) {
      if (now) for (const s of now.squares) if (s.count || s.target > 1) out.push({ what: s.text, was: '', now: far(s) })
      continue
    }
    put(`Card for ${year}`, `${sizeOf(was)} by ${sizeOf(was)}`, `${sizeOf(now)} by ${sizeOf(now)}`)
    for (const s of was.squares) if (nameOf(s) && !now.squares.some((x) => x.id === s.id && nameOf(x))) out.push({ what: nameOf(s), was: far(s), now: 'Off the card' })
    for (const s of now.squares) {
      const from = was.squares.find((x) => x.id === s.id && nameOf(x))
      if (!nameOf(s)) continue
      if (!from) {
        out.push({ what: nameOf(s), was: '', now: s.free ? 'New free square' : s.target > 1 ? `New, ${far(s)}` : `New${isDone(s) ? ', done' : ''}` })
        continue
      }
      put(`${nameOf(from)}: words`, nameOf(from), nameOf(s))
      put(nameOf(s), far(from), far(s))
      if (from.on && s.on) put(`${nameOf(s)}: finished on`, from.on, s.on)
    }
    const both = (x: Card, y: Card) => x.squares.filter((s) => nameOf(s) && y.squares.some((t) => t.id === s.id && nameOf(t)))
    const place = (c: Card, s: Square) => c.squares.findIndex((x) => x.id === s.id)
    const row = (c: Card, s: Square) => `Row ${Math.floor(place(c, s) / sizeOf(c)) + 1}, square ${(place(c, s) % sizeOf(c)) + 1}`
    // A card of another size puts everything somewhere else, which its size already says.
    if (sizeOf(was) === sizeOf(now)) for (const s of both(now, was)) put(`${nameOf(s)}: place`, row(was, s), row(now, s))
    else if (both(was, now).map((s) => s.id).join() !== both(now, was).map((s) => s.id).join()) put(`Card for ${year}: order`, asList(was).join(', '), asList(now).join(', '))
  }
  return out
}

function outcome(d: Data): string {
  const card = current(d, today())
  if (!card) return 'There is no card yet.'
  const list = goals(card), near = oneAway(card).slice(0, 3).map((s) => s.text)
  return `${card.year}: ${list.filter(isDone).length} of ${plural(list.length, 'goal')} done, ${plural(finished(card).length, 'line')}.${near.length ? ` One square from a line: ${near.join(', ')}.` : ''}`
}

export const rules: AppRules<Data> = {
  about: "Bingo is a yearly bingo card of the person's own goals, such as New Year's resolutions. A card has 3, 4 or 5 squares in a row. A square is done once, or counts up to a number. A full row, column or diagonal is a line, and each of the first five lines earns a letter of BINGO. Make only the changes the person asks for, and use their own words for goals.",
  shares: 'your bingo cards and how far along each goal is',
  examples: ['Which goals would finish a line?', 'Make goals with a number in them count up'],
  actions,
  outcome,
  lines,
  restore: (before) => () => before,
  setup(d) {
    const day = today(), now = current(d, day)
    return {
      today: day,
      ...(d.example && { note: 'This is a made-up example. A new card takes its place.' }),
      cards: d.cards.map((c) => ({
        year: c.year, in_use: c === now, size: sizeOf(c), lines_finished: finished(c).length,
        squares_row_by_row: c.squares.map((s, i) => ({ place: i + 1, ...(nameOf(s) ? { text: nameOf(s), ...(s.free ? { free: true } : { done: isDone(s), ...(s.target > 1 && { count: s.count, count_to: s.target }), ...(s.on && { finished_on: s.on }) }) } : { open: true }) })),
      })),
      outcome: outcome(d),
    }
  },
}
