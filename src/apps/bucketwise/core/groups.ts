import type { Sorted } from './sort'
import { addMonths } from './plan'
import type { Account, Group, SpendingSummary } from './types'

/** The pipe has room for this many. */
export const MOST_GROUPS = 7

/** What you start with. Everything about them can be changed. */
export const STARTERS: Group[] = [
  { id: 'g-housing', name: 'Housing', look: 'housing', holds: ['housing', 'home'] },
  { id: 'g-bills', name: 'Bills', look: 'utilities', holds: ['utilities', 'services', 'loans', 'fees'] },
  { id: 'g-food', name: 'Food', look: 'groceries', holds: ['groceries', 'dining'] },
  { id: 'g-transport', name: 'Transport', look: 'transport', holds: ['transport'] },
  { id: 'g-personal', name: 'Personal', look: 'shopping', holds: ['shopping', 'personal', 'medical', 'giving'] },
  { id: 'g-fun', name: 'Fun', look: 'balloon', holds: ['fun', 'travel'] },
]

/** Puts every expense in one of your groups. What fits in none of them becomes a question, and counts as `other` until you answer. */
export function intoGroups(sorted: Sorted[], groups: Group[]): Sorted[] {
  const home = new Map(groups.flatMap((g) => g.holds.map((kind) => [kind, g.id])))
  const ids = new Set(groups.map((g) => g.id))
  return sorted.map((t) => {
    if (t.flow !== 'out' || ids.has(t.category)) return t
    const group = home.get(t.category)
    return group ? { ...t, category: group, question: null } : { ...t, category: 'other', question: t.question ?? 'unsure', chosen: false }
  })
}

/** What to call each group, and spending that is in none yet. */
export const groupNames = (groups: Group[]): Record<string, string> => ({ ...Object.fromEntries(groups.map((g) => [g.id, g.name])), other: 'Not sorted yet' })

/** One of your groups at the pipe, with what it drank in a month. */
export interface Drinker extends Group { spent: number; planned: number | null }

/** All your groups, in your order, also those that got nothing. */
export const drinkers = (totals: Record<string, number>, groups: Group[], categories: SpendingSummary['categories']): Drinker[] =>
  groups.map((g) => ({ ...g, spent: Math.max(0, totals[g.id] ?? 0), planned: categories.find((c) => c.id === g.id)?.planned ?? null }))

/**
 * Months that say nothing about what a normal month costs, because you took money out of a goal bucket to
 * spend. The card is often paid a month after the trip, so the month before counts too.
 */
export const unusual = (sorted: Sorted[]): string[] =>
  [...new Set(sorted.filter((t) => t.category === 'bucket' && t.amount < 0).flatMap((t) => [t.date.slice(0, 7), addMonths(t.date.slice(0, 7), -1)]))]

/** Everything in your accounts, less what you owe on cards. Long loans, like a mortgage, and goal buckets, which you will spend, are left out. */
export const netSavings = (accounts: Pick<Account, 'id' | 'type' | 'balance'>[], buckets: Set<string> = new Set()) =>
  accounts.reduce((n, a) => n + (a.type === 'loan' || buckets.has(a.id) ? 0 : a.type === 'credit' ? -a.balance : a.balance), 0)
