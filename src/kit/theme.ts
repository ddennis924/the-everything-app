import { Color } from 'expo-router'
import { DynamicColorIOS, Platform, useColorScheme, type ColorValue } from 'react-native'

const light = {
  page: '#f2f2f7', card: '#ffffff', ink: '#000000', soft: '#6b6b70', faint: '#8e8e93', line: '#d9d9de', tint: '#0088ff', fill: '#e9e9ee',
  good: '#0b6b1d', goodBg: '#e1f4e4', bad: '#b3261e', badBg: '#fdeae7',
}
const dark: typeof light = {
  page: '#000000', card: '#1c1c1e', ink: '#ffffff', soft: '#a1a1a8', faint: '#7c7c82', line: '#38383a', tint: '#0091ff', fill: '#2c2c2e',
  good: '#6fd97e', goodBg: '#17331b', bad: '#ff9a8a', badBg: '#43201b',
}
export type Colors = Record<keyof typeof light, ColorValue>

const both = (key: keyof typeof light) => DynamicColorIOS({ light: light[key], dark: dark[key] })
/** Apple's own colors, which follow dark mode, raised sheets and the Increase Contrast setting. */
const system: Colors | null = Platform.OS === 'ios'
  ? {
      page: Color.ios.systemGroupedBackground, card: Color.ios.secondarySystemGroupedBackground, ink: Color.ios.label, soft: Color.ios.secondaryLabel,
      faint: Color.ios.tertiaryLabel, line: Color.ios.separator, tint: Color.ios.systemBlue, fill: Color.ios.systemFill, bad: both('bad'), badBg: both('badBg'), good: both('good'), goodBg: both('goodBg'),
    }
  : null

export const useDark = () => useColorScheme() === 'dark'
/** Plain color codes, for the few places that cannot take one of Apple's colors. */
export const useHexColors = () => (useDark() ? dark : light)
export const useColors = (): Colors => {
  const hex = useHexColors()
  return system ?? hex
}
