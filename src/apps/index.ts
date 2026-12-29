import type { Href } from 'expo-router'
import type { SFSymbol } from 'sf-symbols-typescript'

export interface AppInfo {
  name: string
  /** A symbol from Apple's SF Symbols set. */
  symbol: SFSymbol
  color: string
  open: Href
}

/** Every app on the home screen, in order. Add a line here and its screens in `src/app/<name>/`. */
export const apps: AppInfo[] = [
  { name: 'Bucketwise', symbol: 'basket.fill', color: '#5546c8', open: '/bucketwise/month' },
]
