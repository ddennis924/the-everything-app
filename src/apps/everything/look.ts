import { Platform } from 'react-native'
import { useDark } from '../../kit/theme'

const light = { sky: '#e2ebf1', ink: '#20143a', soft: '#5b5472', me: '#20143a', eye: '#e2ebf1', ring: 'rgba(32,20,58,0.15)', card: '#f8fbfd' }
const dark: typeof light = { sky: '#150f22', ink: '#f6eeff', soft: '#aca2c0', me: '#fff1dc', eye: '#20143a', ring: 'rgba(246,238,255,0.16)', card: '#2a2140' }
export const useLook = () => (useDark() ? dark : light)

/** What is written on a friend, in both modes. */
export const INK = '#20143a'
const FRIENDS = ['#ff7d69', '#ffb443', '#5fcd8d', '#80a5ff', '#f88fc1', '#3ac6d0', '#ba99ff', '#f0d040']
export const colorOf = (n: number) => FRIENDS[n % FRIENDS.length]

/** The iPhone's own round letters. */
export const ROUND = Platform.select({ ios: 'ui-rounded', default: 'ui-rounded, system-ui, sans-serif' })

/** Soft, uneven shapes in a box of 100. */
export const SHAPES = [
  'M50 3C71 1 95 17 97 44C99 71 83 97 54 97C25 98 4 80 3 53C2 26 27 5 50 3Z',
  'M46 4C72 0 98 23 96 51C95 79 76 96 48 97C20 97 1 75 4 47C7 22 24 7 46 4Z',
  'M54 3C80 5 97 27 97 52C96 80 72 98 46 96C19 95 2 72 4 46C6 20 28 1 54 3Z',
]
