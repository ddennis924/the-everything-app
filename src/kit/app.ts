import type { Href } from 'expo-router'
import type { SFSymbol } from 'sf-symbols-typescript'
import type { AppRules, Copied } from './actions'
import { createStore, type Store } from './store'

// What an app and the wrapper around it know about each other. An app never imports the wrapper, so it works the same alone.

/** Everything the wrapper needs from an app. */
export interface App<D = any> extends AppRules<D>, Copied<D> {
  name: string
  /** Its folder in `src/app` and in `src/apps`. */ folder: string
  /** From Apple's SF Symbols. */ symbol: SFSymbol
  color: string
  /** Its first screen. */ open: Href
  /** All of it is in `Page.tsx`, so the builder can open it and try changes on a copy of its data. */ page?: true
  /** More things of its own for the home screen, such as apps that aren't finished. */ tiles?: Store<Tile[]>
}

export interface Tile { name: string; symbol: SFSymbol; color: string; open: Href; /** A word under its name. */ note?: string }

/** This build holds one app and nothing around it. */
export const alone = Boolean(process.env.EXPO_PUBLIC_ONLY)
/** Whether your data also has a copy on your own server. The wrapper fills this in. */
export const copied = createStore(false)
/** The folders of the apps with `page`. `src/apps/index.ts` fills this in. */
export const openable = createStore<string[]>([])
