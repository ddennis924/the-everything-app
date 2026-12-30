import type { App } from '../../kit/app'
import { rules } from './ai'
import about from './app.json'
import { arrive, emptyData, reminder, skip, type Data } from './core'
import { store } from './store'

/** All that Everything knows about Replies. */
export const replies = {
  ...(about as Pick<App, 'name' | 'folder' | 'symbol' | 'color' | 'open'>),
  ...rules,
  store,
  apart: [],
  leaveOut: ['people', 'never', 'heard'], // Other people's names stay on this phone.
  fresh: (d) => !d.people.length && !rules.lines(emptyData(), d).length,
  example: () => false,
  page: true,
  takes: { skip, add: arrive },
  remind: (d) => (d.hour === null ? null : { hour: d.hour, body: d.people.length ? reminder(d.people) : null, arrived: 'Someone may be waiting for your reply.' }),
} satisfies App<Data>
