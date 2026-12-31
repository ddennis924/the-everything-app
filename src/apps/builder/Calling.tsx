import { useEffect } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { tick } from '../../kit/feel'
import { useStore } from '../../kit/store'
import { call, hangUp, loud, mute } from '../../kit/talk'
import { useColors } from '../../kit/theme'
import { Body, Glyph } from '../../kit/ui'

/** A dot that swells with Claude's voice. It only moves while Claude speaks. */
function Dot() {
  const c = useColors(), size = useSharedValue(0)
  useEffect(() => loud.subscribe(() => { size.value = withTiming(loud.get(), { duration: 110, reduceMotion: ReduceMotion.System }) }), [size])
  const swell = useAnimatedStyle(() => ({ transform: [{ scale: 0.55 + size.value * 0.45 }] }))
  return <View style={s.dot}><Animated.View style={[s.fill, { backgroundColor: c.tint }, swell]} /></View>
}

/** What the glass bar shows during a call: who speaks, what was said last, and two buttons. */
export function Calling({ busy, onOpen }: { /** What the builder is doing. */ busy?: string; onOpen: () => void }) {
  const c = useColors(), { on, speaking, muted, said } = useStore(call)
  const state = on === 'calling' ? 'Calling Claude' : muted ? "Claude can't hear you" : busy || (speaking ? 'Claude' : 'Listening')
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={said ? `${state}. ${said.text}` : state} accessibilityHint="Opens the chat" onPress={onOpen} style={s.open}>
        <Dot />
        <View style={s.words}>
          <Body small soft oneLine>{state}</Body>
          {said && <Body small oneLine style={said.who === 'you' && { color: c.soft }}>{said.text}</Body>}
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={muted ? 'Let Claude hear you' : 'Mute'} disabled={on !== 'on'} hitSlop={4} onPress={() => { tick(); mute(!muted) }} style={({ pressed }) => [s.round, { backgroundColor: muted ? c.tint : c.pale }, pressed && s.pressed]}>
        <Glyph name={muted ? 'mic.slash.fill' : 'mic.fill'} size={18} color={muted ? c.page : c.tint} />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="End the call" hitSlop={4} onPress={() => { tick(); hangUp() }} style={({ pressed }) => [s.round, { backgroundColor: c.bad }, pressed && s.pressed]}>
        <Glyph name="xmark" size={17} color={c.page} />
      </Pressable>
    </>
  )
}

const s = StyleSheet.create({
  open: { flex: 1, minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 12 },
  words: { flex: 1 },
  dot: { width: 28, height: 28 },
  fill: { flex: 1, borderRadius: 14 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  pressed: { transform: [{ scale: 0.95 }] },
})
