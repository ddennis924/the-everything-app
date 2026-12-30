import type { Href } from 'expo-router'
import type { SFSymbol } from 'sf-symbols-typescript'
import type { AppRules, Copied } from './actions'
import { createStore } from './store'

// What an app and the wrapper around it know about each other. An app never imports the wrapper, so it works the same alone.

/** Everything the wrapper needs from an app. */
export interface App<D = any> extends AppRules<D>, Copied<D> {
  name: string
  /** Its folder in `src/app` and in `src/apps`. */ folder: string
  /** From Apple's SF Symbols. */ symbol: SFSymbol
  color: string
  /** Its first screen. */ open: Href
}

/** This build holds one app and nothing around it. */
export const alone = Boolean(process.env.EXPO_PUBLIC_ONLY)
/** Whether your data also has a copy on your own server. The wrapper fills this in. */
export const copied = createStore(false)
