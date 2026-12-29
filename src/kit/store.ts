import { useSyncExternalStore } from 'react'

export interface Store<T> {
  get(): T
  set(change: (old: T) => T): void
  subscribe(listener: () => void): () => void
}

/** Shared state that screens can watch. Pass `keep` to save it on the phone after every change. */
export function createStore<T>(start: T, keep?: (value: T) => void): Store<T> {
  let value = start
  const listeners = new Set<() => void>()
  const get = () => value
  const subscribe = (l: () => void) => {
    listeners.add(l)
    return () => void listeners.delete(l)
  }
  return {
    get,
    set(change) {
      const next = change(value)
      if (next === value) return
      value = next
      keep?.(value)
      for (const l of listeners) l()
    },
    subscribe,
  }
}

/** Reads a store on a screen, and redraws the screen when it changes. */
export const useStore = <T>(store: Store<T>): T => useSyncExternalStore(store.subscribe, store.get, store.get)
