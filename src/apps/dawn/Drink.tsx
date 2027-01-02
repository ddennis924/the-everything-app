import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Easing, ReduceMotion, useSharedValue, withTiming } from 'react-native-reanimated'
import { tick } from '../../kit/feel'
import { Head, Tap } from './Bits'
import { GLASS } from './scenes'
import { Stage } from './Stage'

/** How long the glass takes to empty once you say you drank it. */
const GULP = 1100
/** Says what to drink. You put the phone down for it, and tap once after. */
export function Drink({ name, note, size, onDone }: { name: string; note: string; size: number; onDone: () => void }) {
  const none = useSharedValue(0), out = useSharedValue(0), time = useSharedValue(0), [drunk, setDrunk] = useState(false)
  useEffect(() => {
    if (!drunk) return
    const how = { duration: GULP, reduceMotion: ReduceMotion.Never }
    out.set(withTiming(1, { ...how, easing: Easing.inOut(Easing.quad) }))
    time.set(withTiming(GULP / 1000, { ...how, easing: Easing.linear }))
    const timer = setTimeout(onDone, GULP + 150)
    return () => clearTimeout(timer)
  }, [drunk]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <Head title={name === 'Water' ? 'Drink a glass of water' : name} more={note} />
      <View pointerEvents="none" accessibilityElementsHidden style={s.middle}><Stage scene={GLASS} size={size * 1.15} inn={none} out={out} time={time} wind={none} /></View>
      <Tap label="Done" onPress={() => { if (!drunk) { tick(); setDrunk(true) } }} />
    </>
  )
}

const s = StyleSheet.create({ middle: { flex: 1, alignItems: 'center', justifyContent: 'center' } })
