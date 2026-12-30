import { day, INCOME, NOT_COUNTED } from './spending'
import type { Account, Transaction } from './types'

/**
 * Why a transaction needs your eye. Until you answer, it is left out of the totals, except for 'unsure':
 * that is spending for certain, so it counts as money out while it waits.
 */
export type Question = 'person' | 'out' | 'in' | 'card' | 'unsure'

export interface Sorted extends Omit<Transaction, 'ownCategory'> {
  /** 'out' is spending, 'in' is income, 'moved' is neither. */
  flow: 'out' | 'in' | 'moved'
  /** For moved money: how much it adds to its row. The arriving half of a transfer adds nothing. */
  moved: number
  question: Question | null
  /** You chose the category, here or for everything with this name. */
  chosen: boolean
  /** You chose it for everything with this name. */
  always: boolean
  /** What kind of payment the bank says it is. */
  bankSays: string
  /** The account at the other end, when both ends of a transfer are yours. */
  other: string | null
}

const MOVED = new Set(['invest', 'saving', 'card', 'transfer'])
const PERSON = /\b(zelle|venmo|cash ?app|paypal|apple cash|(interac )?e[- ]?(transfer|tfr))\b/i
const BROKER =
  /\b(vanguard|fidelity|fid bkg|schwab|robinhood|wealthfront|betterment|acorns|e\*?trade|webull|m1 finance|sofi invest|interactive brokers|ameritrade|merrill|treasury ?direct|moneyline|moneylink|ally invest|coinbase|kraken|tiaa|questrade|wealthsimple)\b/i
const INTEREST = /\bint(e?re?st|rst)?\b.*\b(paid|pay|payment|pymn?t|earned)\b/i
/** How banks write pay. Some then file it as a plain deposit, which would leave it out until you say what it is. */
const PAY = /\b(payroll|salary|wages|paycheck|pay ?check|dir(ect)?[ -]?dep(osit)?)\b/i
const TRANSFER_WORDS = /transfer|xfer|payment|pymt|autopay|deposit/i
/** TD's own code for one e-transfer. The next one to the same person has another. */
const CODE = /\*{3}\w{3}\b/g
/** Two halves of one transfer can post this many days apart. */
const WINDOW = 5

/** The part of a name that stays the same from one payment to the next, without confirmation numbers. */
export function nameKey(name: string): string {
  const words = name
    .toLowerCase()
    .replace(CODE, '')
    .replace(/\b(conf|confirmation|ref|trace|web id|ppd id|id)\b.*$/, '')
    .split(/[^\p{L}\p{N}&']+/u)
  return words.filter((w) => w && !/\d/.test(w)).join(' ') || name.toLowerCase()
}
/** False when a name is only an app, such as "Zelle", which could be anyone. */
export const canRepeat = (name: string) => nameKey(name).replace(PERSON, '').replace(/\b(payment|transfer|send|to|from)\b/g, '').trim() !== ''

const NOISE = /\b(pos|pur|purchase|debit card|debit|checkcard|sig|ach|ppd|web|recurring|authorized|timestamp|llc|inc)\b/gi
/** Bank text made readable: "TST* NOODLE PLACE 0412" becomes "Noodle Place". Names that are already tidy stay as they are. */
export function tidy(name: string): string {
  const text = name.replace(CODE, '').replace(/\be-tfr\b/i, 'E-TRANSFER').replace(/^\w{2,4}\s?\*\s*/, '').replace(/\b(conf|confirmation|ref|trace|transaction|web id|ppd id|id)\b.*$/i, '')
  if (/[a-z]/.test(text)) return text.trim()
  const words = text
    .replace(NOISE, ' ')
    .split(/[\s*]+/)
    .filter((w) => /\p{L}/u.test(w) && !/\d{3,}/.test(w))
  const plain = words.map((w) => (/^(atm|irs|usa)$/i.test(w) ? w : /^(to|from|of|and|for|the|in|on|at)$/i.test(w) ? w.toLowerCase() : w.length < 3 ? w : w[0] + w.slice(1).toLowerCase())).join(' ').replace(/( (to|from|in|on|at|of|for))+$/, '')
  return plain ? plain[0].toUpperCase() + plain.slice(1) : name
}

type Place = 'invest' | 'saving' | 'card' | 'loan' | 'cash' | 'bucket'
export const isSavings = (a: Account | undefined) => ['savings', 'money market', 'cd'].includes(a?.subtype ?? '')
function placeOf(a: Account | undefined): Place {
  if (a?.type === 'investment' || a?.type === 'brokerage') return 'invest'
  if (a?.type === 'credit') return 'card'
  if (a?.type === 'loan') return 'loan'
  return isSavings(a) ? 'saving' : 'cash'
}

/**
 * Decides what each transaction means for your month. Buying investments, saving, paying a card and moving
 * money between your own accounts are not spending, and money coming back from them is not income.
 *
 * `buckets` are the accounts of goals you will spend. Only what goes in and comes back out counts, as `bucket`.
 */
export function sortOut(transactions: Transaction[], accounts: Account[], rules: Record<string, string>, today: string, buckets: Set<string> = new Set()): Sorted[] {
  const places = new Map(accounts.map((a) => [a.id, buckets.has(a.id) ? 'bucket' : placeOf(a)]))
  const cards = accounts.filter((a) => placeOf(a) === 'card' && a.mask).map((a) => a.mask!)
  const rows = transactions.map((t) => {
    const place = places.get(t.accountId) ?? 'cash'
    const own = t.ownCategory ?? (place === 'bucket' ? undefined : rules[nameKey(t.name)])
    let category = own ?? t.category
    if (!own && place !== 'invest' && place !== 'loan' && place !== 'bucket') {
      if (place === 'card') {
        // Brokers do not take credit cards, so this is a fee or a subscription.
        if (category === 'invest') category = 'services'
        // Money back onto a card, with no shop named, is a payment to it. Some banks call it a loan payment.
        if ((category === 'transfer' && t.amount < 0) || (category === 'loans' && TRANSFER_WORDS.test(t.name))) category = 'card'
      } else if (['transfer', 'services', 'other'].includes(category) && BROKER.test(t.name)) category = 'invest'
      else if (category === 'transfer' && t.amount < 0 && INTEREST.test(t.name)) category = 'interest'
      else if (['transfer', 'other'].includes(category) && t.amount < 0 && PAY.test(`${t.name} ${t.text ?? ''}`) && !PERSON.test(t.name)) category = 'income'
    }
    return { t, own, place, category, pair: null as null | { place: Place; category: string; accountId: string } }
  })
  type R = (typeof rows)[number]

  // Find both halves of each transfer: the same amount leaving one account and reaching another within a few days.
  const mayMove = (r: R) => (r.own ? MOVED.has(r.own) : MOVED.has(r.category) || ['other', 'moneyin', 'loans', 'housing'].includes(r.category) || r.place === 'loan' || r.place === 'bucket')
  const matches = (out: R, into: R) => {
    if (out.t.accountId === into.t.accountId || Math.abs(day(out.t.date) - day(into.t.date)) > WINDOW) return false
    if (into.place === 'loan') return true
    const outside = [out, into].filter((r) => r.place !== 'bucket')
    if (outside.length < 2) return outside.every((r) => MOVED.has(r.category) || (TRANSFER_WORDS.test(r.t.name) && !['loans', 'housing'].includes(r.category)))
    if ([out, into].some((r) => ['loans', 'housing'].includes(r.category))) return false
    return MOVED.has(out.category) || MOVED.has(into.category) || (TRANSFER_WORDS.test(out.t.name) && TRANSFER_WORDS.test(into.t.name))
  }
  // Two days can have two exchange rates, so Canadian dollars are compared as they were.
  const sum = ({ t }: R) => `${t.canadian === undefined ? 'US' : 'CA'}${Math.round(Math.abs(t.canadian ?? t.amount) * 100)}`
  const arrivals = new Map<string, R[]>()
  for (const r of rows) {
    if (r.t.amount >= 0 || !mayMove(r)) continue
    arrivals.set(sum(r), [...(arrivals.get(sum(r)) ?? []), r])
  }
  for (const out of rows) {
    if (out.t.amount <= 0 || !mayMove(out)) continue
    let best: R | null = null
    const gap = (r: R) => Math.abs(day(out.t.date) - day(r.t.date))
    for (const into of arrivals.get(sum(out)) ?? []) {
      if (!into.pair && matches(out, into) && (!best || gap(into) < gap(best))) best = into
    }
    if (best) {
      out.pair = { place: best.place, category: best.category, accountId: best.t.accountId }
      best.pair = { place: out.place, category: out.category, accountId: out.t.accountId }
    }
  }

  return rows.map(({ t, own, place, category: found, pair }): Sorted => {
    const { ownCategory: _, ...plain } = t
    const leaving = t.amount > 0
    let category = found
    let moved = t.amount
    let question: Question | null = null

    if (!own && place === 'bucket') {
      category = 'ignore'
      moved = 0
    } else if (pair?.place === 'bucket' && !t.ownCategory) {
      category = 'bucket'
    } else if (!own && place === 'loan') {
      // The payment counts where it left from. What the lender shows is the same money again.
      category = 'ignore'
      moved = 0
    } else if (!own && !pair && place === 'invest') {
      // Buying, selling and dividends inside an investment account never touch your month.
      category = 'invest'
      moved = 0
    } else if (pair && leaving && pair.place === 'loan') {
      if (MOVED.has(category)) category = 'loans'
    } else if (pair) {
      const [from, to] = leaving ? [place, pair.place] : [pair.place, place]
      const hints = [category, pair.category]
      const is = (k: 'invest' | 'saving') => from === k || to === k || hints.includes(k)
      if (!own) category = to === 'card' ? 'card' : is('invest') ? 'invest' : is('saving') ? 'saving' : 'transfer'
      const back = (category === 'invest' || category === 'saving') && from === category && to !== category
      const within = (category === 'invest' || category === 'saving') && from === category && to === category
      moved = !leaving || within ? 0 : back ? -t.amount : t.amount
    } else if (category === 'saving' && place === 'saving') {
      moved = -t.amount
    } else if (category === 'card' && (!leaving || place === 'card')) {
      moved = 0
    }

    if (!own && !pair && (place === 'cash' || place === 'saving' || (place === 'card' && leaving))) {
      const settled = day(today) - day(t.date) > WINDOW // Give the other half time to show up.
      if (category === 'other' && !leaving) category = 'transfer'
      if (category === 'transfer' && PERSON.test(t.name)) question = 'person'
      else if (category === 'transfer' && settled) question = leaving ? 'out' : 'in'
      else if (category === 'card' && place !== 'card' && leaving && settled && !cards.some((mask) => t.name.includes(mask))) question = 'card'
    }
    if (!own && !question && category === 'other') question = 'unsure'
    const flow = category in INCOME ? 'in' : category in NOT_COUNTED ? 'moved' : 'out'
    return { ...plain, category, flow, moved: flow === 'moved' ? moved : 0, question, chosen: Boolean(own), always: Boolean(own && !t.ownCategory), bankSays: t.category, other: pair?.accountId ?? null }
  })
}

export interface Month {
  /** YYYY-MM */
  month: string
  spent: number
  income: number
  /** What you kept: money in, less money out and what went into goal buckets. */
  kept: number
  /** What each line, income row and moved row adds up to, without anything it can't count until you answer. */
  totals: Record<string, number>
  days: Record<string, { spent: number; income: number }>
  questions: Sorted[]
  list: Sorted[]
}

export function monthOf(sorted: Sorted[], month: string): Month {
  const m: Month = { month, spent: 0, income: 0, kept: 0, totals: {}, days: {}, questions: [], list: sorted.filter((t) => t.date.startsWith(month)) }
  for (const t of m.list) {
    if (t.question) m.questions.push(t)
    if (t.question && t.question !== 'unsure') continue
    const value = t.flow === 'out' ? t.amount : t.flow === 'in' ? -t.amount : t.moved
    m.totals[t.category] = (m.totals[t.category] ?? 0) + value
    if (t.flow === 'moved') continue
    const d = (m.days[t.date] ??= { spent: 0, income: 0 })
    if (t.flow === 'out') {
      m.spent += value
      d.spent += value
    } else {
      m.income += value
      d.income += value
    }
  }
  m.kept = m.income - m.spent - (m.totals.bucket ?? 0)
  return m
}

/** Accounts that look connected twice, which would count everything in them twice. */
export function connectedTwice(accounts: Account[]): Account[] {
  return accounts.filter((a, i) =>
    a.mask && accounts.slice(0, i).some((b) => b.itemId !== a.itemId && b.mask === a.mask && b.type === a.type && b.subtype === a.subtype && b.name === a.name),
  )
}
