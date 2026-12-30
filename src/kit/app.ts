import type { Href } from 'expo-router'
import type { SFSymbol } from 'sf-symbols-typescript'
import type { AppRules, Copied } from './actions'
import { createStore } from './store'

// What an app and the wrapper around it know about each other. An app never imports the wrapper, so it works the same alone.

/** Something the Shortcuts app passed on, such as a notification. */
export interface Arrival { title: string; details: string; /** The app it came from. */ source: string; /** When, in milliseconds. */ at: number }
/** One reminder a day. */
export interface Daily {
  /** 0 to 23. */ hour: number
  /** Null when there is nothing to remind you of. */ body: string | null
  /** The words for something that arrives while the app is closed. */ arrived?: string
}

/** Everything the wrapper needs from an app. */
export interface App<D = any> extends AppRules<D>, Copied<D> {
  name: string
  /** Its folder in `src/app` and in `src/apps`. */ folder: string
  /** From Apple's SF Symbols. */ symbol: SFSymbol
  color: string
  /** Its first screen. */ open: Href
  /** Takes what the Shortcuts action "Send to an app" passes on. `skip` is a pattern over "title, new line, details" for what to leave out. iOS checks it before anything is kept. */
  takes?: { skip: (d: D) => string; add: (item: Arrival) => (d: D) => D }
  /** Its reminder, made again whenever its data changes. Null for none. */
  remind?: (d: D) => Daily | null
}

/** This build holds one app and nothing around it. */
export const alone = Boolean(process.env.EXPO_PUBLIC_ONLY)
/** Whether your data also has a copy on your own server. The wrapper fills this in. */
export const copied = createStore(false)
