import { createContext, useContext } from 'react'
import { DynamicColorIOS, Platform, useColorScheme, type ColorValue } from 'react-native'

// Warm paper and dark ink, with one accent. Any other color has to mean something.
const light = {
  page: '#faf8f5', card: '#ffffff', ink: '#2b2928', soft: '#66615d', faint: '#948e89', line: '#ebe7e1', fill: '#f3f0ea', pale: '#ddd7cf',
  tint: '#5546c8', washA: '#ffdcc7', washB: '#ddd3ff', low: '#f1eefd', mid: '#dcd5fa', high: '#bdb1f2',
  good: '#1f6b3a', goodBg: '#e4f2e6', bad: '#ad3420', badBg: '#fcebe5',
}
const dark: typeof light = {
  page: '#151312', card: '#211e1d', ink: '#f6f2ed', soft: '#aaa39d', faint: '#827b76', line: '#35312f', fill: '#2d2927', pale: '#4b4541',
  tint: '#a99eff', washA: '#4a2c1f', washB: '#30275a', low: '#2a2640', mid: '#39325f', high: '#4f4589',
  good: '#83d396', goodBg: '#1c3323', bad: '#ff9d88', badBg: '#43231b',
}
type Name = keyof typeof light
export type Colors = Record<Name, ColorValue> & { /** How full a bar is. */ meter: ColorValue }

/** On the phone, each color switches between light and dark by itself. */
const phone =
  Platform.OS === 'ios' ? (Object.fromEntries((Object.keys(light) as Name[]).map((k) => [k, DynamicColorIOS({ light: light[k], dark: dark[k] })])) as Record<Name, ColorValue>) : null

export const useDark = () => useColorScheme() === 'dark'
/** Plain color codes, for the few places that cannot take a switching color. */
export const useHexColors = (): typeof light => ({ ...(useDark() ? dark : light), ...(useContext(Look) as Partial<typeof light> | null) })
/** Gives everything inside it other colors, for an app with a look of its own. Use plain color codes. */
export const Look = createContext<Partial<Colors> | null>(null)
export const useColors = (): Colors => {
  const hex = useHexColors(), look = useContext(Look), base = { ...hex, ...phone, ...look }
  return { ...base, meter: look?.meter ?? base.ink }
}

/** Soft light in four corners, for the pages that belong to no single app. Glass needs color behind it to look like glass. */
export const GLOW = {
  light: { sky: light.page, spots: [['0% 0%', '#cbc0ff'], ['100% 8%', '#ffd0b5'], ['0% 78%', '#b5e3ee'], ['100% 100%', '#e6c8ff']], look: { card: 'rgba(255,255,255,0.62)', line: 'rgba(43,41,40,0.1)', pale: 'rgba(85,70,200,0.13)', soft: '#57524f' } },
  dark: { sky: '#100e17', spots: [['0% 0%', '#40318f'], ['100% 8%', '#6b3524'], ['0% 78%', '#0f4c5c'], ['100% 100%', '#51296f']], look: { card: 'rgba(255,255,255,0.09)', line: 'rgba(255,255,255,0.12)', pale: 'rgba(255,255,255,0.16)', soft: '#c0b9b4' } },
}

/** New York, the iPhone's own serif. For big numbers and the one line that opens a screen. */
export const SERIF = Platform.select({ ios: 'ui-serif', default: 'Georgia, serif' })

/** White or dark, whichever is easier to read on a color such as `#5546c8`. */
export function inkOn(color: string): string {
  const part = (at: number) => { const v = parseInt(color.slice(at, at + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
  const light = 0.2126 * part(1) + 0.7152 * part(3) + 0.0722 * part(5)
  return 1.05 / (light + 0.05) >= 4 ? '#ffffff' : dark.page
}
