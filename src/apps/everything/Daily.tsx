import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { SlideInDown } from 'react-native-reanimated'
import { done, tick } from '../../kit/feel'
import { Glyph } from '../../kit/ui'
import type { Kind } from './core'
import { ROUND, useLook } from './look'

/** How tall it is, so the map can make room. */
export const DAILY = 218
export const ICON = { seen: 'person.2.fill', call: 'phone.fill', text: 'message.fill' } as const
const WAYS: [Kind, string][] = [['text', 'Texted'], ['call', 'Called'], ['seen', 'Saw']]

/** The question of the day. The map is the answer: pick how, then tap everyone it goes for. */
export function Daily({ when, kind, count, bottom, onKind, onDone, onLater }: { when: 'today' | 'yesterday'; kind: Kind; count: number; bottom: number; onKind: (k: Kind) => void; onDone: () => void; onLater: () => void }) {
  const c = useLook()
  return (
    <Animated.View entering={SlideInDown.springify().damping(18)} style={[s.card, { backgroundColor: c.me, bottom: bottom + 10 }]}>
      <View style={s.head}>
        <Text style={[s.title, { color: c.eye }]}>Who did you talk to {when}?</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Later" hitSlop={12} onPress={onLater}><Glyph name="xmark" size={18} color={c.eye} /></Pressable>
      </View>
      <View style={s.ways}>
        {WAYS.map(([k, label]) => {
          const on = k === kind
          return (
            <Pressable key={k} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { tick(); onKind(k) }} style={[s.way, { borderColor: c.eye }, on && { backgroundColor: c.eye }]}>
              <Glyph name={ICON[k]} size={16} color={on ? c.me : c.eye} />
              <Text style={[s.word, { color: on ? c.me : c.eye }]}>{label}</Text>
            </Pressable>
          )
        })}
      </View>
      <Pressable accessibilityRole="button" onPress={() => { done(); onDone() }} style={({ pressed }) => [s.done, pressed && { transform: [{ scale: 0.97 }] }]}>
        <Text style={s.doneText}>{count ? `That's everyone (${count})` : 'Nobody'}</Text>
      </Pressable>
    </Animated.View>
  )
}

const s = StyleSheet.create({
  card: { position: 'absolute', left: 12, right: 12, height: DAILY - 20, borderRadius: 32, borderCurve: 'continuous', padding: 18, justifyContent: 'space-between' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flex: 1, fontFamily: ROUND, fontSize: 21, lineHeight: 26, fontWeight: '800', letterSpacing: -0.3 },
  ways: { flexDirection: 'row', gap: 8 },
  way: { flex: 1, height: 46, borderRadius: 23, borderWidth: 1.5, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  word: { fontFamily: ROUND, fontSize: 15, fontWeight: '700' },
  done: { height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffb443' },
  doneText: { fontFamily: ROUND, fontSize: 17, fontWeight: '800', color: '#20143a' },
})
