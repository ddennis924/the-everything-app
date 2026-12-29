import { createContext, useContext, useState, useSyncExternalStore } from 'react'
import type { LayoutChangeEvent } from 'react-native'
import type { Store } from './store'

/** Which part of a scrolling page is on screen, from top to bottom. */
export interface Band { from: number; to: number }
export const Sight = createContext<Store<Band> | null>(null)

const none = () => () => {}
/**
 * Whether something is on screen, for things that move and shouldn't use the battery when nobody can see them.
 * Give `onLayout` to a view that sits directly on the page. It redraws only when the answer changes.
 */
export function useInSight() {
  const band = useContext(Sight)
  const [place, setPlace] = useState<{ y: number; height: number } | null>(null)
  const look = () => {
    if (!band || !place) return true
    const { from, to } = band.get()
    return to > place.y && from < place.y + place.height
  }
  const seen = useSyncExternalStore(band?.subscribe ?? none, look, look)
  const onLayout = ({ nativeEvent: { layout: { y, height } } }: LayoutChangeEvent) => setPlace((old) => (old?.y === y && old.height === height ? old : { y, height }))
  return { seen, onLayout }
}
