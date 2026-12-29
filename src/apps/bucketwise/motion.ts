import { useIsFocused } from 'expo-router'
import type { ViewStyle } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import { useLowPowerMode } from '../../kit/battery'
import { useInSight } from '../../kit/sight'

export type Moves = NonNullable<ViewStyle['transform']>

/** Whether a drawing may move: only while you can see it, and never in Low Power Mode or with Reduce Motion on. */
export function useMoving() {
  const still = useReducedMotion(), saving = useLowPowerMode(), here = useIsFocused()
  const { seen, onLayout } = useInSight()
  return { moving: seen && here && !still && !saving, onLayout }
}

/** Repeats forever, away from the app's own code, so taps and scrolling never wait for it. */
export const loop = (frames: Record<string, { transform: Moves; opacity?: number }>, ms: number, how: 'linear' | 'ease-in' | 'ease-in-out' = 'linear', delay = 0) =>
  ({ animationName: frames, animationDuration: ms, animationDelay: delay, animationIterationCount: 'infinite', animationTimingFunction: how }) as object
/** There and back again. */
export const sway = (rest: object[], far: object[], ms: number, delay = 0) => loop({ '0%': { transform: rest as Moves }, '50%': { transform: far as Moves }, '100%': { transform: rest as Moves } }, ms, 'ease-in-out', delay)
