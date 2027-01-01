import { useRef, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, withSpring, type SharedValue } from 'react-native-reanimated'
import { tick } from '../../kit/feel'
import { ROUND, useLook } from './look'

const YEAR = 365, KNOB = 30
const words = (days: number) => (days < 4 ? 'Now' : days < 56 ? `In ${Math.max(1, Math.round(days / 7))} ${days < 11 ? 'week' : 'weeks'}` : `In ${Math.round(days / 30.4)} months`)

/** Pull it, and see where everyone drifts if nobody gets in touch. Let go, and they come back. */
export function Ahead({ ahead }: { ahead: SharedValue<number> }) {
  const c = useLook(), [wide, setWide] = useState(200), [said, setSaid] = useState('Now'), last = useRef('Now'), room = wide - KNOB
  const show = (days: number) => {
    ahead.value = days
    const now = words(days)
    if (now === last.current) return
    last.current = now
    tick()
    setSaid(now)
  }
  const back = () => {
    ahead.value = withSpring(0, { damping: 15, stiffness: 60 })
    last.current = 'Now'
    setSaid('Now')
  }
  const pull = usePanGesture({
    runOnJS: true,
    minDistance: 2,
    onUpdate: (e) => show(Math.min(1, Math.max(0, e.translationX / room)) * YEAR),
    onFinalize: back,
  })
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: (Math.max(0, ahead.value) / YEAR) * room }] }))
  return (
    <GestureDetector gesture={pull}>
      <View collapsable={false} accessible accessibilityLabel="Look ahead. Pull to see where everyone drifts if nobody gets in touch" onLayout={(e) => setWide(e.nativeEvent.layout.width)} style={s.all}>
        <Text style={[s.text, { color: said === 'Now' ? c.soft : c.ink }]}>{said === 'Now' ? 'Pull to look ahead' : `${said}, if it stays quiet`}</Text>
        <View style={s.track}>
          {Array.from({ length: 13 }, (_, i) => <View key={i} style={[s.dot, { backgroundColor: c.ink, opacity: 0.5 - i * 0.03 }]} />)}
          <Animated.View style={[s.knob, { backgroundColor: c.me }, knob]} />
        </View>
      </View>
    </GestureDetector>
  )
}

const s = StyleSheet.create({
  all: { flex: 1, height: 64, justifyContent: 'flex-end', gap: 4 },
  text: { fontFamily: ROUND, fontSize: 15, lineHeight: 20, fontWeight: '600' },
  track: { height: KNOB, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: KNOB / 2 - 2 },
  dot: { width: 4, height: 4, borderRadius: 2 },
  knob: { position: 'absolute', left: 0, top: 0, width: KNOB, height: KNOB, borderRadius: KNOB / 2 },
})
