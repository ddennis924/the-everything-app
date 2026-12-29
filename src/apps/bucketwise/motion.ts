import { useIsFocused } from 'expo-router'
import { useReducedMotion } from 'react-native-reanimated'
import { useLowPowerMode } from '../../kit/battery'
import { useInSight } from '../../kit/sight'

/** Whether a drawing may move: only while you can see it, and never in Low Power Mode or with Reduce Motion on. */
export function useMoving() {
  const still = useReducedMotion(), saving = useLowPowerMode(), here = useIsFocused()
  const { seen, onLayout } = useInSight()
  return { moving: seen && here && !still && !saving, onLayout }
}
