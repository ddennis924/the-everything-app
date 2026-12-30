import type { App } from '../../kit/app'
import { rules, untouched } from './ai'
import about from './app.json'
import type { Data } from './core/types'
import { store } from './store'

/** All that Everything knows about Newsfeed. */
export const newsfeed = {
  ...(about as Pick<App, 'name' | 'folder' | 'symbol' | 'color' | 'open'>),
  ...rules,
  store,
  apart: [],
  leaveOut: ['stories', 'checks', 'read'], // These can be fetched again, and what you read is nobody's business.
  fresh: untouched,
  example: () => false,
  page: true,
} satisfies App<Data>
