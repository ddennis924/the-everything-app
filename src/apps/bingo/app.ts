import type { App } from '../../kit/app'
import { rules } from './ai'
import about from './app.json'
import type { Data } from './core/card'
import { store } from './store'

/** All that the wrapper knows about Bingo. */
export const bingo = {
  ...(about as Pick<App, 'name' | 'folder' | 'symbol' | 'color' | 'open'>),
  ...rules,
  store,
  apart: [],
  leaveOut: [],
  fresh: (d) => d.example || !d.cards.length,
  example: (d) => d.example,
  page: true,
} satisfies App<Data>
