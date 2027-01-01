import { useRef, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, withTiming, type SharedValue } from 'react-native-reanimated'
import { tick } from '../../kit/feel'
import { Glyph } from '../../kit/ui'
import { CALM } from './calm'
import { Glass, useSky } from './glass'

const YEAR = 365, KNOB = 46, TALL = 56
const words = (days: number) => (days < 4 ? 'Now' : days < 56 ? `In ${Math.max(1, Math.round(days / 7))} ${days < 11 ? 'week' : 'weeks'}` : `In ${Math.round(days / 30.4)} months`)

/** Pull it, and see where everyone drifts if nobody gets in touch. Let go, and they come back. */
export function Pull({ ahead }: { ahead: SharedValue<number> }) {
  const c = useSky(), [wide, setWide] = useState(240), [said, setSaid] = useState('Now'), last = useRef('Now'), room = Math.max(1, wide - KNOB - 10)
  const show = (days: number) => {
    ahead.value = days
    const now = words(days)
    if (now === last.current) return
    last.current = now
    tick()
    setSaid(now)
  }
  const pull = usePanGesture({
    runOnJS: true,
    minDistance: 2,
    onUpdate: (e) => show(Math.min(1, Math.max(0, e.translationX / room)) * YEAR),
    onFinalize: () => {
      ahead.value = withTiming(0, CALM)
      last.current = 'Now'
      setSaid('Now')
    },
  })
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: (Math.max(0, ahead.value) / YEAR) * room }] }))
  return (
    <GestureDetector gesture={pull}>
      <View collapsable={false} accessible accessibilityLabel="Look ahead. Pull to see where everyone drifts if nobody gets in touch" onLayout={(e) => setWide(e.nativeEvent.layout.width)} style={s.all}>
        {said !== 'Now' && <Text style={[s.said, { color: c.ink }]}>{said}, if it stays quiet</Text>}
        <Glass style={s.bar}>
          {said === 'Now' && <Text style={[s.text, { color: c.ink }]}>Look ahead</Text>}
          <Animated.View style={[s.knob, { backgroundColor: c.fill }, knob]}><Glyph name="chevron.right.2" size={16} color={c.ink} /></Animated.View>
        </Glass>
      </View>
    </GestureDetector>
  )
}

const s = StyleSheet.create({
  all: { flex: 1 },
  said: { position: 'absolute', left: 0, right: 0, top: -32, textAlign: 'center', fontSize: 17, lineHeight: 22, fontWeight: '600' },
  bar: { height: TALL, borderRadius: TALL / 2, justifyContent: 'center' },
  text: { textAlign: 'center', fontSize: 16, lineHeight: 21, fontWeight: '500', paddingLeft: KNOB - 10 },
  knob: { position: 'absolute', left: 5, top: 5, width: KNOB, height: KNOB, borderRadius: KNOB / 2, alignItems: 'center', justifyContent: 'center' },
})
