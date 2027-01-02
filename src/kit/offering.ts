import type { ComponentType } from 'react'
import { createStore, type Store } from './store'

// What an app lets other apps show and read. An app names it in its `offers.ts`, and `offers.tsx` is how another app gets to it.

/** What a piece hears from the app it sits in. */
export interface PieceProps {
  /** Tells the app around it that you are finished here, with a word about how it went. */ done: (what?: string) => void
  /** It sits on something dark, whatever mode the iPhone is in. */ dark: boolean
}
/** A part of the screen that stays this app's own: it looks and works as made here, on this app's own data. */
export interface Shown { /** What it shows and when it is done, for whoever builds another app. */ about: string; /** Loaded when it is first shown. */ show: () => ComponentType<PieceProps> }
/** Plain data to read. Nobody can change anything with it. */
export interface Given<D = any> { /** What it holds, field by field. */ about: string; give: (d: D) => unknown }
/** By a short name that stays the same, because other apps use it. */
export type Offers<D = any> = Record<string, Shown | Given<D>>

/** Everything that is offered, by the app's folder. `src/apps/index.ts` fills this in. */
export const offering = createStore<Record<string, { offers: Offers; store: Store<any> }>>({})
/** Finds `plants/thirsty`: what the app `plants` offers as `thirsty`. Null when it isn't there. */
export function offered(all: ReturnType<typeof offering.get>, of: string) {
  const [folder, name, more] = of.split('/'), app = more === undefined && Object.hasOwn(all, folder) ? all[folder] : undefined
  return app && name && Object.hasOwn(app.offers, name) ? { offer: app.offers[name], store: app.store } : null
}
