import { useEffect } from 'react'
import { ScrollView, StyleSheet, View, type ColorValue } from 'react-native'
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated'
import { listening, loud } from './listen'
import { useStore } from './store'
import { useColors } from './theme'
import { Body } from './ui'

const BARS = [0.45, 0.8, 1, 0.7, 0.4]
function Bar({ voice, share, color }: { voice: SharedValue<number>; share: number; color: ColorValue }) {
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: 0.18 + voice.value * share * 0.82 }] }))
  return <Animated.View style={[s.bar, { backgroundColor: color }, style]} />
}
/** Bars that move with your voice, so you see at once that you're heard. They move only while you talk. */
export function Ear({ still }: { /** Out of sight. */ still?: boolean }) {
  const c = useColors(), voice = useSharedValue(0)
  useEffect(() => (still ? undefined : loud.subscribe(() => { voice.value = withTiming(loud.get(), { duration: 70, reduceMotion: ReduceMotion.System }) })), [voice, still])
  return <View style={s.ear}>{BARS.map((share, i) => <Bar key={i} voice={voice} share={share} color={c.tint} />)}</View>
}

/** What it is doing, in words. */
export const hears = (on: string) => ({ starting: 'One moment', getting: 'Getting ready, only this once' })[on] ?? 'Listening'

/** Your words as you say them, where you would otherwise type. */
export function Hearing({ before = '', still, style }: { /** What you typed first. */ before?: string; still?: boolean; style?: object }) {
  const { on, text } = useStore(listening), c = useColors(), all = [before.trim(), text].filter(Boolean).join(' ')
  return (
    <View accessible accessibilityLabel={all || hears(on)} style={[s.row, style]}>
      <Ear still={still} />
      <ScrollView style={s.room} contentContainerStyle={s.words} ref={(r) => { r?.scrollToEnd({ animated: false }) }}>
        <Body style={!all && { color: c.soft }}>{all || hears(on)}</Body>
      </ScrollView>
    </View>
  )
}

const s = StyleSheet.create({
  ear: { flexDirection: 'row', alignItems: 'center', gap: 2.5, height: 24 },
  bar: { width: 3, height: 24, borderRadius: 1.5 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingHorizontal: 8, paddingTop: 6, minHeight: 36, flexGrow: 1, flexShrink: 1 },
  room: { flexGrow: 0, flexShrink: 1, flexBasis: 'auto', maxHeight: 132 },
  words: { paddingBottom: 6 },
})
