import type { Href } from 'expo-router'
import type { SFSymbol } from 'sf-symbols-typescript'
import type { AppRules, Copied } from './actions'
import type { Offers } from './offering'
import { createStore, type Store } from './store'
import type { Widgets } from './widgets'

// What an app and the wrapper around it know about each other. An app never imports the wrapper, so it works the same alone.

/** Something the Shortcuts app passed on, such as a notification. */
export interface Arrival { title: string; details: string; /** The app it came from. */ source: string; /** When, in milliseconds. */ at: number }
/** One reminder a day. */
export interface Daily {
  /** 0 to 23. */ hour: number
  /** Null when there is nothing to remind you of. */ body: string | null
  /** What it is about is done for today, so the next one comes tomorrow. Leave it out for one that comes every day. */ done?: boolean
  /** The words for something that arrives while the app is closed. */ arrived?: string
}

/** Everything the wrapper needs from an app. */
export interface App<D = any> extends AppRules<D>, Copied<D> {
  name: string
  /** Its folder in `src/app` and in `src/apps`. */ folder: string
  /** From Apple's SF Symbols. */ symbol: SFSymbol
  color: string
  /** Its first screen. */ open: Href
  /** All of it is in `Page.tsx`, so the builder can open it and try changes on a copy of its data. */ page?: true
  /**
   * It has many pages and something to protect, such as your bank. The builder then tries changes on made-up data, from `trial.ts`, and a
   * change reaches your phone only after the iPhone test. `held`: files of its own that can't be changed there. `tour`: its parts of that test.
   */ trial?: Trial
  /** More things of its own for the home screen, such as apps that aren't finished. */ tiles?: Store<Tile[]>
  /** Takes what the Shortcuts action "Send to an app" passes on. `skip` is a pattern over "title, new line, details" for what to leave out. iOS checks it before anything is kept. */
  takes?: { skip: (d: D) => string; add: (item: Arrival) => (d: D) => D }
  /** Its reminder, made again whenever its data changes. Null for none. */
  remind?: (d: D) => Daily | null
  /** What its tile in Everything says right now. Without it, the tile has only its name and symbol. */
  front?: (d: D, at: Date) => Front
  /** What it shows on the Home Screen, from its `widgets.ts`. Drawn again whenever its data changes. */
  widgets?: Widgets<D>
  /** What other apps may show and read of it, from its `offers.ts`. Nothing, unless it says so. */
  offers?: Offers<D>
}

/** The one thing a tile says, as plain data. */
export interface Front {
  /** An amount or a count, large. It gives the app a tile as wide as the page. */ big?: string
  /** A few words. */ line: string
  /** Something that waits for you, such as "3 to sort". */ badge?: string
  /** At most three, side by side. Without any, the app's symbol is drawn large. */ pictures?: Picture[]
}
export type Picture = { svg: string } | { /** `data:image/…` */ uri: string; /** A photo, cut out as a circle. */ round?: true }
export interface Trial { held: string[]; tour: string[] }
export interface Tile { name: string; symbol: SFSymbol; color: string; open: Href; /** A word under its name. */ note?: string }

/** This build holds one app and nothing around it. */
export const alone = Boolean(process.env.EXPO_PUBLIC_ONLY)
/** Whether your data also has a copy on your own server. The wrapper fills this in. */
export const copied = createStore(false)
/** The folders of the apps with `page`. `src/apps/index.ts` fills this in. */
export const openable = createStore<string[]>([])
/** The apps with `trial`, by folder. `src/apps/index.ts` fills this in. */
export const trials = createStore<Record<string, Trial>>({})
/** Where an app can be changed while you use it. Whatever can do that fills this in, once it is set up. */
export const changeIt = createStore<((folder: string) => Href) | null>(null)
