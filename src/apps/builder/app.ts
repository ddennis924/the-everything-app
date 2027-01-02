import type { App } from '../../kit/app'
import { rules } from './ai'
import about from './app.json'
import type { Data } from './core'
import { store, tiles } from './store'

/** All that Everything knows about the builder. */
export const builder = {
  ...(about as Pick<App, 'name' | 'folder' | 'symbol' | 'color' | 'open'>),
  ...rules,
  store,
  tiles,
  front: () => ({ line: 'Change an app, or make one' }),
  apart: [],
  leaveOut: ['drafts'],
  fresh: (d) => !d.wishes.length,
  example: () => false,
} satisfies App<Data>
