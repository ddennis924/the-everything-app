import { storage } from './storage'
import { createStore, type Store } from './store'

/** Data an app keeps on the phone. `empty` is a new app's data, and fills in whatever an older version didn't have yet. */
export function saved<T extends object>(key: string, empty: T): Store<T> {
  let start = empty
  try {
    start = { ...empty, ...(JSON.parse(storage.get(key) ?? '{}') as Partial<T>) }
  } catch {
    // Unreadable data must not keep the app from opening. It stays where it is until something new is saved.
  }
  return createStore(start, (d) => storage.set(key, JSON.stringify(d)))
}
