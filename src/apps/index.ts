import { openable, trials, type App } from '../kit/app'
import { offering } from '../kit/offering'
import { bucketwise } from './bucketwise/app'
import { builder } from './builder/app'
import { everything } from './everything/app'
import { dawn } from './dawn/app'

/** Every app, in the order of the home screen. Add a line here for a new one, and one in `rules.ts`. */
const all: App[] = [bucketwise, builder, everything, dawn]

/** The ones in this build: all of them, or the one that `EXPO_PUBLIC_ONLY` names. */
export const apps = all.filter((a) => !process.env.EXPO_PUBLIC_ONLY || a.folder === process.env.EXPO_PUBLIC_ONLY)
openable.set(() => apps.filter((a) => a.page).map((a) => a.folder))
trials.set(() => Object.fromEntries(apps.flatMap((a) => (a.trial ? [[a.folder, a.trial]] : []))))
// One with something to protect, such as your bank, never offers anything.
offering.set(() => Object.fromEntries(apps.flatMap((a) => (a.offers && !a.trial ? [[a.folder, { offers: a.offers, store: a.store }]] : []))))
