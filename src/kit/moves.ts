import type { ViewStyle } from 'react-native'

export type Moves = Extract<NonNullable<ViewStyle['transform']>, readonly unknown[]>
export type Ease = 'linear' | 'ease-in' | 'ease-in-out'
/** A movement that repeats forever. The keys of `frames` are percentages. */
export interface Loop { frames: Record<string, { transform: Moves; opacity?: number }>; ms: number; ease: Ease; /** Less than 0 starts partway through. */ delay: number }

export const loop = (frames: Loop['frames'], ms: number, ease: Ease = 'linear', delay = 0): Loop => ({ frames, ms, ease, delay })
/** There and back again. */
export const sway = (rest: object[], far: object[], ms: number, delay = 0) => loop({ '0%': { transform: rest as Moves }, '50%': { transform: far as Moves }, '100%': { transform: rest as Moves } }, ms, 'ease-in-out', delay)

const turn = (angle: string) => (parseFloat(angle) * Math.PI) / 180

/** Adds up a list of moves to one matrix: a, b, c, d, tx, ty. */
export function matrix(moves: Moves): number[] {
  let m = [1, 0, 0, 1, 0, 0]
  for (const move of moves) {
    const [[kind, value]] = Object.entries(move as object) as [string, number | string][]
    const n = Number(value), r = turn(String(value))
    const [a, b, c, d, x, y] =
      kind === 'translateX' ? [1, 0, 0, 1, n, 0]
      : kind === 'translateY' ? [1, 0, 0, 1, 0, n]
      : kind === 'scale' ? [n, 0, 0, n, 0, 0]
      : kind === 'scaleX' ? [n, 0, 0, 1, 0, 0]
      : kind === 'scaleY' ? [1, 0, 0, n, 0, 0]
      : kind === 'rotate' ? [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0]
      : kind === 'skewX' ? [1, 0, Math.tan(r), 1, 0, 0]
      : [NaN, NaN, NaN, NaN, NaN, NaN]
    if (Number.isNaN(a)) throw new Error(`${kind} can't repeat yet`)
    m = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d, m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]
  }
  return m
}

/** The frames as plain numbers for iOS: when, opacity, then the matrix. */
export const steps = (frames: Loop['frames']) => Object.entries(frames).map(([at, f]) => [parseFloat(at) / 100, f.opacity ?? 1, ...matrix(f.transform)])
