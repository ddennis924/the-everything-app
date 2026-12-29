import { storage } from '../../kit/storage'
import { createStore } from '../../kit/store'
import { emptyData } from './core/changes'
import type { Data } from './core/types'

export * from './core/changes'

const KEY = 'bucketwise'
/** Payments are most of the data and seldom change, so they are kept apart. Typing an amount then saves a few kilobytes, not all of it. */
const PAYMENTS = 'bucketwise.payments'

function load(): Data {
  try {
    const saved = storage.get(KEY), payments = storage.get(PAYMENTS)
    if (!saved) return emptyData()
    const d: Data = { ...emptyData(), ...JSON.parse(saved), ...(payments && { transactions: JSON.parse(payments) }) }
    // Older versions kept payments with the rest. They move before anything else is saved, or the next save would drop them.
    if (!payments) storage.set(PAYMENTS, JSON.stringify(d.transactions))
    return d
  } catch {
    return emptyData()
  }
}

/** Everything Bucketwise remembers. Bank tokens are not in here: they are in the Keychain. */
export const store = createStore(load(), ({ transactions, ...rest }, old) => {
  if (transactions !== old.transactions) storage.set(PAYMENTS, JSON.stringify(transactions))
  storage.set(KEY, JSON.stringify(rest))
})
