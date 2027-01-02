import type { App } from '../../kit/app'
import { fresh, rules } from './ai'
import about from './app.json'
import type { Data } from './core'
import { store } from './store'

export const dawn = {
  ...(about as Pick<App, 'name' | 'folder' | 'symbol' | 'color' | 'open'>),
  ...rules,
  store,
  apart: [],
  // Dreams are nobody else's.
  leaveOut: ['dreams'],
  fresh,
  example: () => false,
  page: true,
} satisfies App<Data>
