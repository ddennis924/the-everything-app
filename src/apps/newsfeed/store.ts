import { storage } from '../../kit/storage'
import { createStore } from '../../kit/store'
import { emptyData } from './core/changes'
import type { Data } from './core/types'

export * from './core/changes'

const KEY = 'newsfeed'
/** Stories are most of the data and can be fetched again, so opening one doesn't save them all. */
const STORIES = 'newsfeed.stories'

function load(): Data {
  const read = (key: string): object => {
    try {
      return JSON.parse(storage.get(key) ?? '{}') as object
    } catch {
      return {}
    }
  }
  return { ...emptyData(), ...read(STORIES), ...read(KEY) }
}

/** Everything Newsfeed remembers. What it fetched is here too, so there is something to read without a connection. */
export const store = createStore(load(), ({ stories, checks, ...rest }, old) => {
  if (stories !== old.stories || checks !== old.checks) storage.set(STORIES, JSON.stringify({ stories, checks }))
  storage.set(KEY, JSON.stringify(rest))
})
