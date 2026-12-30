import { storage } from './storage'
import { createStore, type Store } from './store'

type Place = Pick<typeof storage, 'get' | 'set'>

/** Makes `saved` for one place to keep things. The builder gives each draft a place of its own. */
export const savedIn = (place: Place) => <T extends object>(key: string, empty: T): Store<T> => {
  let start = empty
  try {
    start = { ...empty, ...(JSON.parse(place.get(key) ?? '{}') as Partial<T>) }
  } catch {
    // Unreadable data must not keep the app from opening. It stays where it is until something new is saved.
  }
  return createStore(start, (d) => place.set(key, JSON.stringify(d)))
}

/** Data an app keeps on the phone. `empty` is a new app's data, and fills in whatever an older version didn't have yet. */
export const saved = savedIn(storage)
