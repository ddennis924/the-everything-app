import type { Sorted } from './sort'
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

/** Everything in your accounts, less what you owe on cards. Long loans, like a mortgage, are left out. */
export const netSavings = (accounts: Pick<Account, 'type' | 'balance'>[]) =>
  accounts.reduce((n, a) => n + (a.type === 'loan' ? 0 : a.type === 'credit' ? -a.balance : a.balance), 0)
