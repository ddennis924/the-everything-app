import { useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { sceneScale } from './pipeArt'

/** The drawing and the water below it share one size, so they always meet. */
export function useScale(across: number): number {
  const { height } = useWindowDimensions(), { top, bottom } = useSafeAreaInsets()
  const above = top + 54, below = Math.max(bottom, 21) + 54 + 10 // The glass bars, and some air.
  return sceneScale(across, height - above - below)
}
