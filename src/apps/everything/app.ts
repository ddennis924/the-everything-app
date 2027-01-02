import type { App } from '../../kit/app'
import { fresh, rules } from './ai'
import about from './app.json'
import { arrive, skip, type Data } from './core'
import { store } from './store'
import { offers } from './offers'
import { widgets } from './widgets'

export const everything = {
  ...(about as Pick<App, 'name' | 'folder' | 'symbol' | 'color' | 'open'>),
  ...rules,
  store,
  widgets,
  offers,
  apart: [],
  // Whoever has the address can read the calendar, and friends' numbers are theirs.
  leaveOut: ['link', 'reach'],
  fresh,
  example: () => false,
  page: true,
  remind: (d: Data) => ({ hour: d.hour ?? 21, body: d.hour === null || !d.friends.length ? null : `Who did you talk to ${d.hour >= 17 ? 'today' : 'yesterday'}?` }),
  takes: { skip, add: (item) => (d) => arrive(d, item) },
} satisfies App<Data>
