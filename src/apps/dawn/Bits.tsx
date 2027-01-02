import { Pressable, StyleSheet, Text, View } from 'react-native'
import { SERIF } from '../../kit/theme'
import { Glyph } from '../../kit/ui'
import { weekOf, type Streak } from './core'
import { useInk } from './look'

/** What a screen is about, and one quiet line under it. */
export function Head({ title, more }: { title: string; more?: string }) {
  const c = useInk()
  return (
    <View style={s.head}>
      <Text accessibilityRole="header" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7} style={[s.title, { color: c.ink }]}>{title}</Text>
      {!!more && <Text style={[s.more, { color: c.soft }]}>{more}</Text>}
    </View>
  )
}

/** The one thing to tap. `quiet` is only words. */
export function Tap({ label, quiet, onPress }: { label: string; quiet?: boolean; onPress: () => void }) {
  const c = useInk()
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.tap, !quiet && { backgroundColor: c.ink }, pressed && s.dim]}>
      <Text style={[s.label, { color: quiet ? c.ink : c.paper }]}>{label}</Text>
    </Pressable>
  )
}
/** Small words at the edge of a page. */
export function Aside({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useInk()
  return <Pressable accessibilityRole="button" hitSlop={{ left: 10, right: 10 }} onPress={onPress} style={({ pressed }) => [s.aside, pressed && s.dim]}><Text style={[s.small, { color: c.soft }]}>{label}</Text></Pressable>
}

const NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
/** This week as seven small marks. */
export function Week({ day, full, streak }: { day: string; full: string[]; streak: Streak }) {
  const c = useInk()
  return (
    <View style={s.week}>
      {weekOf(day).map((x, i) => {
        const did = full.includes(x), froze = streak.frozen.includes(x), now = x === day
        return (
          <View key={x} accessible accessibilityLabel={`${NAMES[i]}: ${did ? 'done' : froze ? 'saved by a freeze' : now ? 'today' : x < day ? 'missed' : 'to come'}`} style={s.day}>
            <Text style={[s.letter, { color: now ? c.ink : c.soft }, now && s.now]}>{NAMES[i][0]}</Text>
            <View style={s.mark}>
              {froze ? <Glyph name="snowflake" size={13} color={c.soft} /> : <View style={did ? [s.dot, { backgroundColor: c.ink }] : now ? [s.dot, s.ring, { borderColor: c.ink }] : [s.speck, { backgroundColor: c.faint }]} />}
            </View>
          </View>
        )
      })}
    </View>
  )
}

const s = StyleSheet.create({
  head: { gap: 10 },
  title: { fontFamily: SERIF, fontSize: 40, lineHeight: 47, letterSpacing: -0.8 },
  more: { fontSize: 17, lineHeight: 24 },
  tap: { minHeight: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  label: { fontSize: 17, lineHeight: 22, fontWeight: '500' },
  aside: { minHeight: 44, justifyContent: 'center' },
  small: { fontSize: 15, lineHeight: 20 },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: 6, width: 24 },
  letter: { fontSize: 13, lineHeight: 17 },
  now: { fontWeight: '600' },
  mark: { height: 14, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 9, height: 9, borderRadius: 4.5 },
  ring: { borderWidth: 1.5 },
  speck: { width: 4, height: 4, borderRadius: 2 },
  dim: { opacity: 0.55 },
})
