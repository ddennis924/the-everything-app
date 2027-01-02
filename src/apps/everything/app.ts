import type { App } from '../../kit/app'
import { fresh, rules } from './ai'
import about from './app.json'
import { today } from '../../kit/date'
import { arrive, askAt, dayToAsk, isDue, skip, type Data } from './core'
import { front } from './front'
import { store } from './store'
import { offers } from './offers'
import { widgets } from './widgets'

export const everything = {
  ...(about as Pick<App, 'name' | 'folder' | 'symbol' | 'color' | 'open'>),
  ...rules,
  store,
  front,
  widgets,
  offers,
  apart: [],
  // Whoever has the address can read the calendar, and friends' numbers are theirs.
  leaveOut: ['link', 'reach'],
  fresh,
  example: () => false,
  page: true,
  remind: (d: Data) => ({ hour: askAt(d) ?? 9, body: d.hour === null || !d.friends.length ? null : 'Who did you talk to yesterday?', done: !isDue(d, dayToAsk(today())) }),
  takes: { skip, add: (item) => (d) => arrive(d, item) },
} satisfies App<Data>
