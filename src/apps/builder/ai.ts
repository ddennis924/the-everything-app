import { action, find, type AppRules } from '../../kit/actions'
import { VOICES } from '../../kit/voices'
import { EFFORTS, MODELS, type Data } from './core'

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
    choose_model: action('Chooses which Claude builds the apps, and how long it thinks. It starts with the next thing the person says in the Builder.', {
      model: { kind: 'text', options: MODELS, about: 'Opus is the most capable, Sonnet is quicker, Haiku is the quickest. Automatic is the usual choice.' },
      effort: { kind: 'text', options: EFFORTS, about: 'Low answers sooner and uses less of the plan. Automatic is the usual choice, and thinks as long as High.' },
    }, (d: Data, { model, effort }) => ({ ...d, model: (model as Data['model'] | undefined) ?? d.model, effort: (effort as Data['effort'] | undefined) ?? d.effort })),
    choose_voice: action('Chooses whose voice Claude has when the person talks with it out loud in the Builder. It starts with the next call.', {
      voice: { kind: 'text', options: VOICES, about: 'George is warm and British, Lily is warm and British, Sarah is soft, Jessica is lively, Eric and Will are friendly.', needed: true },
    }, (d: Data, { voice }) => ({ ...d, voice: voice as Data['voice'] })),
  },
  // The server doesn't have the drafts: they stay on the phone. Then it says nothing about them.
  setup: (d) => ({ waiting_to_start: d.wishes, unfinished: (d as Partial<Data>).drafts?.map((x) => x.name), unfinished_on_home_screen: d.home, model: d.model, effort: d.effort, voice: d.voice }),
  outcome: (d) => (d.wishes.length ? `Open the Builder to start on ${d.wishes.map((w) => w.name).join(', ')}.` : 'Nothing is waiting to be built.'),
  lines: (a, b) => [
    ...b.wishes.filter((w) => !a.wishes.some((x) => x.name === w.name && x.wish === w.wish)).map((w) => ({ what: `New app: ${w.name}`, was: '', now: w.wish })),
    ...a.wishes.filter((w) => !b.wishes.some((x) => x.name === w.name && x.wish === w.wish)).map((w) => ({ what: `New app: ${w.name}`, was: w.wish, now: 'Not started' })),
    ...(a.home === b.home ? [] : [{ what: 'Unfinished apps on the home screen', was: a.home ? 'Shown' : 'Hidden', now: b.home ? 'Shown' : 'Hidden' }]),
    ...(a.model === b.model ? [] : [{ what: 'Claude that builds', was: a.model, now: b.model }]),
    ...(a.effort === b.effort ? [] : [{ what: 'How long it thinks', was: a.effort, now: b.effort }]),
    ...(a.voice === b.voice ? [] : [{ what: 'Voice of Claude', was: a.voice ?? 'George', now: b.voice }]),
  ],
  restore: (before) => (d) => ({ ...d, wishes: before.wishes, home: before.home, model: before.model, effort: before.effort, voice: before.voice }),
  shares: 'the names of your unfinished apps, and what you asked for',
}
