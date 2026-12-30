import { openable, type App } from '../kit/app'
import { bingo } from './bingo/app'
import { bucketwise } from './bucketwise/app'
import { builder } from './builder/app'
import { newsfeed } from './newsfeed/app'
import { replies } from './replies/app'

/** Every app, in the order of the home screen. Add a line here for a new one, and one in `rules.ts`. */
const all: App[] = [bucketwise, bingo, newsfeed, replies, builder]

/** The ones in this build: all of them, or the one that `EXPO_PUBLIC_ONLY` names. */
export const apps = all.filter((a) => !process.env.EXPO_PUBLIC_ONLY || a.folder === process.env.EXPO_PUBLIC_ONLY)
openable.set(() => apps.filter((a) => a.page).map((a) => a.folder))
