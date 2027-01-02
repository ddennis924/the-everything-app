import { action, type AppAI } from '../kit/actions'
import { storage } from '../kit/storage'
import { createStore, type Store } from '../kit/store'

// The wrapper's own settings, changed the same way as those of any app.
// They stay on the phone and never go through the server, so nothing outside it can widen what Claude may see.

export interface Own { /** Claude may look up single things, such as payments. */ details: boolean }

const DETAILS = 'ask.payments'
export const own: Store<Own> = createStore<Own>({ details: storage.get(DETAILS) !== 'no' }, (o) => storage.set(DETAILS, o.details ? 'yes' : 'no'))

const said = (o: Own) => (o.details ? 'Allowed' : 'Not allowed')
export const everything: AppAI<Own> & { store: Store<Own> } = {
  about: 'The settings around all the apps. The Claude key and the server are connected by hand, in Ask settings. What the apps may use of the iPhone, such as the camera or Health, only the person can allow: under What apps may use in Ask settings.',
  shares: '',
  examples: [],
  actions: {
    set_details: action('Changes whether Claude may look up single things in the apps, such as payments, or only sees the setup and totals. Suggest it only when the person asks for it.', {
      allowed: { kind: 'yes', about: 'Claude may look them up.', needed: true },
    }, (_: Own, v) => ({ details: v.allowed })),
  },
  setup: (o) => ({ claude_may_look_up_details: o.details }),
  outcome: (o) => (o.details ? 'Claude can look up single things, such as payments.' : 'Claude sees only the setup and totals.'),
  lines: (a, b) => (a.details === b.details ? [] : [{ what: 'Let Claude look at details, such as payments', was: said(a), now: said(b) }]),
  restore: (before) => () => before,
  store: own,
}
