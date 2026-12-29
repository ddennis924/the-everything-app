import { expect, test } from 'vitest'
import { loop, matrix, steps, sway } from './moves'

const near = (a: number[], b: number[]) => a.forEach((n, i) => expect(n).toBeCloseTo(b[i], 6))

test('moves add up from left to right, like a style', () => {
  near(matrix([{ translateX: 10 }, { scale: 2 }]), [2, 0, 0, 2, 10, 0])
  near(matrix([{ scale: 2 }, { translateX: 10 }]), [2, 0, 0, 2, 20, 0])
  near(matrix([{ translateY: 3 }, { rotate: '90deg' }]), [0, 1, -1, 0, 0, 3])
  near(matrix([{ skewX: '45deg' }]), [1, 0, 1, 1, 0, 0])
})

test('frames become plain numbers', () => {
  const fall = loop({ '0%': { transform: [{ translateY: 0 }] }, '35%': { opacity: 0.5, transform: [{ translateY: 9 }] }, '100%': { transform: [{ translateY: 0 }] } }, 900)
  near(steps(fall.frames).flat(), [0, 1, 1, 0, 0, 1, 0, 0, 0.35, 0.5, 1, 0, 0, 1, 0, 9, 1, 1, 1, 0, 0, 1, 0, 0])
  expect(sway([{ translateX: 0 }], [{ translateX: 4 }], 100).ease).toBe('ease-in-out')
})
