import * as Linking from 'expo-linking'
import { apps } from '../apps'
import { opens } from '../kit/widgetData'
import { tapped } from '../kit/widgets'

/** A tapped widget opens its app, and tells it what was tapped. Every other link stays as it is. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    const { hostname, path: page, queryParams } = Linking.parse(path), { app, tap } = queryParams ?? {}
    if ((page || hostname) !== 'widget' || typeof app !== 'string') return path
    tapped.set(() => (typeof tap === 'string' ? { app, what: tap } : null))
    return opens(app, apps)
  } catch {
    return path
  }
}
