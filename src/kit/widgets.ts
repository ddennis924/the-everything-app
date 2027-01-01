import type { SFSymbol } from 'sf-symbols-typescript'
import { useEffect, useRef } from 'react'
import { createStore, useStore } from './store'

// What an app shows on the Home Screen and the Lock Screen. An app says in its `widgets.ts` what a widget looks like, as
// plain data. `onHome.tsx` hands that to iOS, which draws it while the app is closed. So a widget can't run code, load
// anything or move, and a new one needs no new native part.

/** One color, or one for light and one for dark. Like `#e0523f`, with two more digits to see through it. */
export type Paint = string | readonly [light: string, dark: string]

/** What every piece can have. Sizes are in points. */
export interface Place {
  /** How far its middle is from the middle of the `layers` around it: right and down. */ at?: readonly [x: number, y: number]
  /** 'full' takes all the room there is. */ w?: number | 'full'; h?: number | 'full'
  /** Room around what is in it. */ pad?: number
  /** A color behind it, and how round its corners are. */ fill?: Paint; round?: number
  /** 0 is gone, 1 is all there. */ see?: number
}
export type Piece = Place & (
  | { text: string; size?: number; weight?: 'regular' | 'medium' | 'semibold' | 'bold' | 'heavy'; font?: 'rounded' | 'serif' | 'monospaced'; color?: Paint; /** The most lines it may take. 1 unless you say so. */ lines?: number }
  /** From Apple's SF Symbols. */
  | { symbol: SFSymbol; size?: number; color?: Paint }
  /** Give it a size. With `line` it is only an outline, this thick. */
  | { shape: 'circle' | 'box'; color: Paint; line?: number }
  /** A PNG or JPEG as `data:image/png;base64,…`, at most 400 KB, for what shapes can't say. Give it a size. */
  | { picture: string }
  /** Side by side. `align` is top, middle or bottom. */
  | { row: Piece[]; gap?: number; align?: 'start' | 'center' | 'end' }
  /** Below each other. `align` is left, middle or right. */
  | { column: Piece[]; gap?: number; align?: 'start' | 'center' | 'end' }
  /** On top of each other, the last one in front. Each sits in the middle, or where its `at` says. */
  | { layers: Piece[] }
  /** Pushes what is beside it apart. */
  | { space: true }
)

/** The last two are on the Lock Screen, where iOS takes the colors away. */
export type Size = 'small' | 'medium' | 'large' | 'circle' | 'wide'
export const SIZES: readonly Size[] = ['small', 'medium', 'large', 'circle', 'wide']
/** How big it is, or a little less. */
export interface Frame { size: Size; w: number; h: number }

export interface Drawing {
  show: Piece
  /** Behind all of it, to the edges. */ back?: Paint
  /** What it says, for VoiceOver. */ says: string
  /** What your app hears in `useTap` when it is tapped. A tap always opens the app. */ tap?: string
}
export interface Widget<D = any> {
  /** In the list you choose from, under the app's name. */ name: string
  /** What it looks like at a moment, which can be days ahead: iOS gets those drawings in advance. Null for a size it isn't made for. */
  draw: (d: D, at: Date, frame: Frame) => Drawing | null
  /** The hours of the day at which it may look different. Only midnight, unless you say so. */ hours?: number[]
}
/** By a short name that stays the same. */
export type Widgets<D = any> = Record<string, Widget<D>>

/** What was tapped last, until the app has heard it. */
export const tapped = createStore<{ app: string; what: string } | null>(null)
/** Hears what you tapped on the Home Screen: the `tap` of the drawing. `app` is the app's own folder. */
export function useTap(app: string, hear: (what: string) => void) {
  const now = useStore(tapped), last = useRef(hear)
  useEffect(() => { last.current = hear })
  useEffect(() => {
    if (now?.app !== app) return
    tapped.set(() => null)
    last.current(now.what)
  }, [now, app])
}
