import { action, find, type AppRules } from '../../kit/actions'
import type { Data } from './core'

/** What an AI can see here, and every change it may make. */
export const rules: AppRules<Data> = {
  about: 'The Builder makes new apps inside Everything, and changes ones that are there, by talking with Claude while the app is on the screen.',
  examples: ['Make me an app for the plants I have to water'],
  actions: {
    start_app: action('Starts building a new app. It begins when the person opens the Builder.', {
      name: { kind: 'text', about: 'A short name for the app, one or two words.', needed: true },
      wish: { kind: 'text', about: 'What the app should do and how it should feel, in up to 200 characters.', needed: true },
    }, (d: Data, { name, wish }) => ({ ...d, wishes: [...d.wishes, { name, wish }] })),
    cancel_app: action('Takes back an app that was asked for and has not been started yet.', {
      name: { kind: 'text', about: 'The name of the app.', needed: true, of: (d: Data) => d.wishes },
    }, (d: Data, { name }) => { const w = find(d.wishes, name, 'app'); return { ...d, wishes: d.wishes.filter((x) => x !== w) } }),
    show_unfinished: action('Shows or hides unfinished apps on the home screen.', { show: { kind: 'yes', about: 'True shows them.', needed: true } }, (d: Data, { show }) => ({ ...d, home: show })),
  },
  // The server doesn't have the drafts: they stay on the phone. Then it says nothing about them.
  setup: (d) => ({ waiting_to_start: d.wishes, unfinished: (d as Partial<Data>).drafts?.map((x) => x.name), unfinished_on_home_screen: d.home }),
  outcome: (d) => (d.wishes.length ? `Open the Builder to start on ${d.wishes.map((w) => w.name).join(', ')}.` : 'Nothing is waiting to be built.'),
  lines: (a, b) => [
    ...b.wishes.filter((w) => !a.wishes.some((x) => x.name === w.name && x.wish === w.wish)).map((w) => ({ what: `New app: ${w.name}`, was: '', now: w.wish })),
    ...a.wishes.filter((w) => !b.wishes.some((x) => x.name === w.name && x.wish === w.wish)).map((w) => ({ what: `New app: ${w.name}`, was: w.wish, now: 'Not started' })),
    ...(a.home === b.home ? [] : [{ what: 'Unfinished apps on the home screen', was: a.home ? 'Shown' : 'Hidden', now: b.home ? 'Shown' : 'Hidden' }]),
  ],
  restore: (before) => (d) => ({ ...d, wishes: before.wishes, home: before.home }),
  shares: 'the names of your unfinished apps, and what you asked for',
}
