import { useEffect } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import * as Haptics from 'expo-haptics'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'
import { useKept } from 'everything/kept'

const SIZE = 4
const WORDS = ['Run 5k', 'Cook 20 meals', 'Call home', 'See snow', 'Read 12', 'No phone in bed', 'Try pottery', 'Swim', 'Learn a song', 'Camp', 'Plant herbs', 'Fix bike', 'New city', 'Write daily', 'Host dinner', 'Nap more']
const LINES = [
  ...Array.from({ length: SIZE }, (_, r) => Array.from({ length: SIZE }, (_, c) => r * SIZE + c)),
  ...Array.from({ length: SIZE }, (_, c) => Array.from({ length: SIZE }, (_, r) => r * SIZE + c)),
  Array.from({ length: SIZE }, (_, i) => i * SIZE + i),
  Array.from({ length: SIZE }, (_, i) => i * SIZE + (SIZE - 1 - i)),
]
const INK = '#2b2928', PAPER = '#fbf3e4', RED = '#c43d2b', FAINT = '#d9cdb8'

function Stamp({ tilt }: { tilt: number }) {
  const drop = useSharedValue(3), seen = useSharedValue(0), spin = useSharedValue(-220)
  useEffect(() => {
    drop.value = withSpring(1, { damping: 11, stiffness: 260 })
    spin.value = withSpring(0, { damping: 9, stiffness: 120 })
    seen.value = withTiming(1, { duration: 90 })
  }, [drop, seen, spin])
  const look = useAnimatedStyle(() => ({ opacity: seen.value, transform: [{ rotate: `${tilt + spin.value}deg` }, { scale: drop.value }] }))
  return (
    <Animated.View style={[StyleSheet.absoluteFill, s.center, look]} pointerEvents="none">
      <Svg width="70%" height="70%" viewBox="0 0 50 50">
        <Path d="M25 3l6.6 14.4 15.6 1.8-11.6 10.7 3.2 15.5L25 37.6 11.2 45.4l3.2-15.5L2.8 19.2l15.6-1.8z" fill="#d9a21b" />
      </Svg>
    </Animated.View>
  )
}

function Square({ word, done, won, order, onPress }: { word: string; done: boolean; won: boolean; order: number; onPress: () => void }) {
  const hop = useSharedValue(0)
  useEffect(() => {
    if (won) hop.value = withDelay(order * 70, withSequence(withTiming(-10, { duration: 140, easing: Easing.out(Easing.quad) }), withSpring(0, { damping: 6 })))
  }, [won, order, hop])
  const look = useAnimatedStyle(() => ({ transform: [{ translateY: hop.value }] }))
  return (
    <Animated.View style={[s.cell, look]}>
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={word} onPress={onPress} style={[s.square, won && s.won]}>
        <Text style={[s.word, done && s.wordDone]}>{word}</Text>
        {done && <Stamp tilt={((order * 37) % 24) - 12} />}
      </Pressable>
    </Animated.View>
  )
}

export default function Bingo() {
  const [done, setDone] = useKept<number[]>('done', [0, 6])
  const rows = LINES.filter((l) => l.every((i) => done.includes(i)))
  const won = new Set(rows.flat())
  const press = (i: number) => {
    const next = done.includes(i) ? done.filter((x) => x !== i) : [...done, i]
    const more = LINES.filter((l) => l.every((x) => next.includes(x))).length > rows.length
    if (more) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)
    setDone(next)
  }
  return (
    <View style={s.page}>
      <Text style={s.title}>Bingo</Text>
      <Text style={s.sum}>
        {done.length} {done.length === 1 ? 'square' : 'squares'}, {rows.length} {rows.length === 1 ? 'row' : 'rows'}
      </Text>
      <View style={s.card}>
        {WORDS.map((w, i) => (
          <Square key={w} word={w} done={done.includes(i)} won={won.has(i)} order={i} onPress={() => press(i)} />
        ))}
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: PAPER, paddingHorizontal: 20, gap: 4 },
  title: { fontFamily: 'ui-serif', fontSize: 40, fontWeight: '700', color: INK },
  sum: { fontSize: 16, color: INK, opacity: 0.7, marginBottom: 12 },
  card: { flexDirection: 'row', flexWrap: 'wrap', borderWidth: 2, borderColor: INK, borderRadius: 8, padding: 4 },
  cell: { width: '25%', aspectRatio: 1, padding: 4 },
  square: { flex: 1, borderWidth: 1, borderColor: FAINT, borderRadius: 4, alignItems: 'center', justifyContent: 'center', padding: 4 },
  won: { backgroundColor: '#f6dfa8', borderColor: INK },
  word: { fontSize: 13, textAlign: 'center', color: INK },
  wordDone: { opacity: 0.35 },
  center: { alignItems: 'center', justifyContent: 'center' },
})
