import { today } from '../../../kit/date'
import type { NewItem, SyncResult } from '../plaid'
import { STARTERS } from './groups'
import { nameKey } from './sort'
import { TAX_YEARS } from './tax'
import type { Data, Goal, Group, Item, Profile, Settings, Transaction } from './types'

/** The coming year once December starts, limited to the years we have tables for. */
function defaultTaxYear(): number {
  const now = new Date()
  const year = now.getFullYear() + (now.getMonth() === 11 ? 1 : 0)
  return Math.min(Math.max(year, TAX_YEARS[0]), TAX_YEARS[TAX_YEARS.length - 1])
}

export const emptyData = (): Data => ({
  version: 1,
  profile: {
    taxYear: defaultTaxYear(), status: 'single', kids: 0, state: 'CA', nyc: false, localPct: 0, over50You: false, over50Spouse: false, jobs: [],
    otherIncome: 0, propertyTax: 0, itemized: 0,
  },
  settings: { inflationPct: 2.5, bonusToGoals: true, spendingMonths: 3 },
  goals: [], budgets: {}, groups: STARTERS, rules: {}, items: [], accounts: [], transactions: [], pending: null, example: false,
})

// Changes. Each takes the current data and returns the new data.
export type Change = (d: Data) => Data

export const setProfile = (profile: Profile): Change => (d) => ({ ...d, profile })
export const setSettings = (change: Partial<Settings>): Change => (d) => ({ ...d, settings: { ...d.settings, ...change } })
export const saveGoal = (goal: Goal): Change => (d) => ({
  ...d, goals: d.goals.some((g) => g.id === goal.id) ? d.goals.map((g) => (g.id === goal.id ? goal : g)) : [...d.goals, goal],
})
export const deleteGoal = (id: string): Change => (d) => ({ ...d, goals: d.goals.filter((g) => g.id !== id) })
export const moveGoal = (id: string, by: number): Change => (d) => {
  const goals = [...d.goals]
  const from = goals.findIndex((g) => g.id === id)
  if (from < 0 || from + by < 0 || from + by >= goals.length) return d
  goals.splice(from + by, 0, ...goals.splice(from, 1))
  return { ...d, goals }
}
export const setBudget = (category: string, amount: number | null): Change => (d) => {
  const { [category]: _, ...budgets } = d.budgets
  return { ...d, budgets: amount === null ? budgets : { ...budgets, [category]: amount } }
}
/** Files a transaction where you say. `every` does the same for all payments with that name, now and later. Null goes back to automatic. */
export const setCategory = (id: string, category: string | null, every = false): Change => (d) => {
  const chosen = d.transactions.find((t) => t.id === id)
  if (!chosen) return d
  const key = nameKey(chosen.name)
  const { [key]: _, ...rules } = d.rules
  const same = (t: Transaction) => t.id === id || (every && nameKey(t.name) === key)
  return {
    ...d,
    rules: every && category ? { ...rules, [key]: category } : category ? d.rules : rules,
    transactions: d.transactions.map((t) => {
      if (!same(t)) return t
      const { ownCategory: _own, ...plain } = t
      return category && !every ? { ...plain, ownCategory: category } : plain
    }),
  }
}
/** Files every payment with this name in one place, now and later. */
export const setRule = (name: string, category: string): Change => (d) => ({
  ...d,
  rules: { ...d.rules, [nameKey(name)]: category },
  transactions: d.transactions.map((t) => {
    if (!t.ownCategory || nameKey(t.name) !== nameKey(name)) return t
    const { ownCategory: _own, ...plain } = t
    return plain
  }),
})
/** Puts every choice back to how it was in `before`, and keeps anything your bank sent since. */
export const restoreChoices = (before: Pick<Data, 'rules' | 'transactions'>): Change => (d) => {
  const own = new Map(before.transactions.map((t) => [t.id, t.ownCategory]))
  const moved = (t: Transaction) => own.has(t.id) && own.get(t.id) !== t.ownCategory
  return {
    ...d,
    rules: before.rules,
    // The same list when no payment moved, so it isn't saved and sent again.
    transactions: !d.transactions.some(moved) ? d.transactions : d.transactions.map((t) => {
      if (!moved(t)) return t
      const { ownCategory: _own, ...plain } = t
      return own.get(t.id) ? { ...plain, ownCategory: own.get(t.id) } : plain
    }),
  }
}
/** Adds or changes a group. The kinds it holds leave the group they were in. */
export const saveGroup = (group: Group, amount: number | null): Change => (d) => {
  const others = (g: Group) => (g.holds.some((kind) => group.holds.includes(kind)) ? { ...g, holds: g.holds.filter((kind) => !group.holds.includes(kind)) } : g)
  const groups = d.groups.map((g) => (g.id === group.id ? group : others(g)))
  return setBudget(group.id, amount)({ ...d, groups: d.groups.some((g) => g.id === group.id) ? groups : [...groups, group] })
}
/** Removes a group. What was in it has to be sorted again. */
export const deleteGroup = (id: string): Change => (d) => {
  const { [id]: _budget, ...budgets } = d.budgets
  return {
    ...d, budgets,
    groups: d.groups.filter((g) => g.id !== id),
    rules: Object.fromEntries(Object.entries(d.rules).filter(([, category]) => category !== id)),
    transactions: d.transactions.map((t) => {
      if (t.ownCategory !== id) return t
      const { ownCategory: _own, ...plain } = t
      return plain
    }),
  }
}
export const setPending = (pending: Data['pending']): Change => (d) => ({ ...d, pending })

export const addItems = (found: NewItem[], kind: Item['kind']): Change => (d) => ({
  ...d,
  pending: null,
  items: [
    ...d.items,
    ...found.filter((f) => !d.items.some((i) => i.id === f.id)).map(({ id, institution }) => ({ id, institution, kind, error: null, lastSynced: null, cursor: null })),
  ],
})
export const removeItem = (id: string): Change => (d) => {
  const accounts = d.accounts.filter((a) => a.itemId !== id)
  const kept = new Set(accounts.map((a) => a.id))
  return { ...d, items: d.items.filter((i) => i.id !== id), accounts, transactions: d.transactions.filter((t) => kept.has(t.accountId)) }
}
export const setItemError = (id: string, error: string | null): Change => (d) => ({
  ...d, items: d.items.map((i) => (i.id === id ? { ...i, error } : i)),
})

/** Merges what the bank sent. Your own categories survive a charge going from pending to posted. */
export const applySync = (itemId: string, r: SyncResult, now = new Date()): Change => (d) => {
  if (!d.items.some((i) => i.id === itemId)) return d
  const known = new Set(r.accounts.map((a) => a.id))
  const byId = new Map(d.transactions.map((t) => [t.id, t]))
  for (const { replaces, ...t } of r.changed) {
    if (!known.has(t.accountId)) continue
    const ownCategory = byId.get(t.id)?.ownCategory ?? (replaces ? byId.get(replaces)?.ownCategory : undefined)
    if (replaces) byId.delete(replaces) // Never count a charge twice, once pending and once posted.
    byId.set(t.id, ownCategory ? { ...t, ownCategory } : t)
  }
  for (const id of r.removed) byId.delete(id)
  // Averages reach back a year at most, so older transactions are dropped to save space.
  const oldest = today(new Date(now.getFullYear() - 1, now.getMonth() - 1, 1))
  const same = !r.changed.length && !r.removed.length && d.transactions.every((t) => t.date >= oldest)
  return {
    ...d,
    items: d.items.map((i) => (i.id === itemId ? { ...i, cursor: r.cursor, error: null, lastSynced: r.ready ? now.toISOString() : i.lastSynced } : i)),
    accounts: [...d.accounts.filter((a) => a.itemId !== itemId), ...r.accounts.map((a) => ({ ...a, itemId }))],
    // The same list when nothing is new, so it isn't saved and sent again.
    transactions: same ? d.transactions : [...byId.values()].filter((t) => t.date >= oldest).sort((a, b) => b.date.localeCompare(a.date)),
  }
}
