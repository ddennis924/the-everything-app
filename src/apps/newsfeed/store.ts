import { saved } from '../../kit/saved'
import { createStore } from '../../kit/store'
import { emptyData } from './core/changes'
import type { Data } from './core/types'

export * from './core/changes'

const { stories, checks, ...rest } = emptyData()
const yours = saved('newsfeed', rest)
/** Stories are most of the data and can be fetched again, so opening one doesn't save them all. */
const fetched = saved('newsfeed.stories', { stories, checks })

const start: Data = { ...yours.get(), ...fetched.get(), settings: { ...rest.settings, ...yours.get().settings } }
/** Everything Newsfeed remembers. What it fetched is here too, so there is something to read without a connection. */
export const store = createStore(start, ({ stories, checks, ...rest }, old) => {
  if (stories !== old.stories || checks !== old.checks) fetched.set(() => ({ stories, checks }))
  yours.set(() => rest)
})
