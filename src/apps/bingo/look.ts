import { Platform } from 'react-native'
import type { Colors } from '../../kit/theme'
import { useDark } from '../../kit/theme'

// Bingo is printed in three inks: blue lines, a pink dauber, and yellow for a line you finished. In the dark, finished lines glow like windows.

const NIGHT = '#131a55'
const INKS = {
  light: { paper: '#fffdf6', print: '#1c2a8c', faded: 'rgba(28,42,140,0.34)', blot: '#ff7a9e', rim: '#f0386b', lit: '#ffd23f', both: '#ff9152', bothRim: '#f2602a', onLit: '#1c2a8c' },
  dark: { paper: '#1c2566', print: '#eef0ff', faded: 'rgba(238,240,255,0.34)', blot: '#cf2f63', rim: '#ff7a9e', lit: '#ffd23f', both: '#ff9152', bothRim: '#f2602a', onLit: NIGHT },
}
export const useInks = () => INKS[useDark() ? 'dark' : 'light']

/** Bingo's colors for everything that isn't the card. Use plain color codes. */
export const useBingo = (): Partial<Colors> =>
  useDark()
    ? { page: '#0d1240', card: 'rgba(255,255,255,0.09)', ink: '#f3f3ff', soft: '#b9bde6', faint: '#8a90c4', line: 'rgba(255,255,255,0.13)', fill: 'rgba(255,255,255,0.08)', pale: 'rgba(255,255,255,0.18)', tint: '#ffd23f', high: '#b8285a' }
    : { page: '#ffd23f', card: 'rgba(255,255,255,0.66)', ink: '#18226f', soft: '#424a86', faint: '#6e72a0', line: 'rgba(28,42,140,0.16)', fill: 'rgba(28,42,140,0.07)', pale: 'rgba(28,42,140,0.16)', tint: '#1c2a8c' }

/** The iPhone's own narrow letters, so a goal fits in a small square. */
export const NARROW = Platform.select({ ios: 'AvenirNextCondensed-DemiBold', default: 'Barlow Condensed, sans-serif-condensed, sans-serif' })
