import type { ViewStyle } from 'react-native'

export type Moves = NonNullable<ViewStyle['transform']>

/** Repeats forever. iOS runs it by itself, without the app's help. */
export const loop = (frames: Record<string, { transform: Moves; opacity?: number }>, ms: number, how: 'linear' | 'ease-in' | 'ease-in-out' = 'linear', delay = 0) =>
  ({ animationName: frames, animationDuration: ms, animationDelay: delay, animationIterationCount: 'infinite', animationTimingFunction: how }) as object
/** There and back again. */
export const sway = (rest: object[], far: object[], ms: number, delay = 0) => loop({ '0%': { transform: rest as Moves }, '50%': { transform: far as Moves }, '100%': { transform: rest as Moves } }, ms, 'ease-in-out', delay)
