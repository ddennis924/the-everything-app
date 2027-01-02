import type { App } from '../../kit/app'
import { rules } from './ai'
import about from './app.json'
import { emptyData } from './core/changes'
import type { Data } from './core/types'
import { front } from './front'
import { store } from './store'

/** All that Everything knows about Bucketwise. */
export const bucketwise = {
  ...(about as Pick<App, 'name' | 'folder' | 'symbol' | 'color' | 'open' | 'trial'>),
  ...rules,
  store,
  front,
  apart: ['transactions'],
  leaveOut: ['pending'], // A half-finished bank sign-in is only good on this phone.
  fresh: (d) => d.example || !(d.items.length || d.transactions.length || rules.lines(emptyData(), d).length),
  example: (d) => d.example,
} satisfies App<Data>
