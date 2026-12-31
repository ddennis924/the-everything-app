import { useEffect } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { listening, loud } from './listen'
import { useStore } from './store'
import { useColors } from './theme'
import { Body } from './ui'

/** A dot that swells with your voice, so you see that you're heard. It moves only while you talk. */
export function Ear({ size = 26, still }: { size?: number; /** Out of sight. */ still?: boolean }) {
  const c = useColors(), swell = useSharedValue(0)
  useEffect(() => (still ? undefined : loud.subscribe(() => { swell.value = withTiming(loud.get(), { duration: 110, reduceMotion: ReduceMotion.System }) })), [swell, still])
  const style = useAnimatedStyle(() => ({ transform: [{ scale: 0.5 + swell.value * 0.5 }] }))
  return <View style={{ width: size, height: size }}><Animated.View style={[{ flex: 1, borderRadius: size / 2, backgroundColor: c.tint }, style]} /></View>
}

/** What it is doing, in words. */
export const hears = (on: string) => ({ starting: 'One moment', getting: 'Getting ready, only this once' })[on] ?? 'Listening. Take your time.'

/** Your words as you say them, where you would otherwise type. */
export function Hearing({ before = '', still }: { /** What you typed first. */ before?: string; still?: boolean }) {
  const { on, text } = useStore(listening), c = useColors(), all = [before.trim(), text].filter(Boolean).join(' ')
  return (
    <View accessible accessibilityLabel={all || hears(on)} style={s.row}>
      <Ear still={still} />
      <ScrollView style={s.room} contentContainerStyle={s.words} ref={(r) => { r?.scrollToEnd({ animated: false }) }}>
        <Body style={!all && { color: c.soft }}>{all || hears(on)}</Body>
      </ScrollView>
    </View>
  )
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingHorizontal: 8, paddingTop: 6, minHeight: 36, flexGrow: 1, flexShrink: 1 },
  room: { flexGrow: 0, flexShrink: 1, flexBasis: 'auto', maxHeight: 132 },
  words: { paddingBottom: 6 },
})
