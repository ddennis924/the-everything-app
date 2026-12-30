import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import Animated, { FadeInDown, LinearTransition, withDelay, withTiming } from 'react-native-reanimated'
import Svg, { Circle, Path } from 'react-native-svg'
import { SERIF, useColors, useHexColors } from '../../kit/theme'
import { Body, Glyph } from '../../kit/ui'
import { daysWaiting, LATE, linkOf, waited, type Person } from './core'

const EDGE = 7, SLANT = 9, STEP = 16
/** The slanted red and blue edge of an airmail letter. */
function Edge({ width }: { width: number }) {
  const { stampA, stampB } = usePost()
  const stripes = (from: number) => Array.from({ length: Math.ceil(width / (STEP * 4)) + 1 }, (_, i) => {
    const x = from + i * STEP * 4
    return `M${x} 0h${STEP}l${-SLANT} ${EDGE}h${-STEP}z`
  }).join('')
  return (
    <Svg width={width} height={EDGE}>
      <Path d={stripes(0)} fill={stampA} />
      <Path d={stripes(STEP * 2)} fill={stampB} />
    </Svg>
  )
}

/** The two inks of the post office. */
function usePost() {
  const c = useHexColors()
  return { stampA: c.bad, stampB: c.tint }
}

/** The round mark a post office leaves, with how long the letter has been lying here. */
function Postmark({ days, turn }: { days: number; turn: number }) {
  const { stampA, stampB } = usePost(), ink = days >= LATE ? stampA : stampB
  return (
    <View style={[s.mark, { transform: [{ rotate: `${turn}deg` }] }]}>
      <Svg width={118} height={68} style={StyleSheet.absoluteFill}>
        <Circle cx={84} cy={34} r={31} stroke={ink} strokeWidth={1.8} fill="none" />
        <Circle cx={84} cy={34} r={26.5} stroke={ink} strokeWidth={0.8} fill="none" />
        {[18, 28, 38, 48].map((y) => <Path key={y} d={`M2 ${y}q6 -5 12 0t12 0t12 0t${y === 18 || y === 48 ? 14 : 10} 0`} stroke={ink} strokeWidth={1.4} fill="none" />)}
      </Svg>
      <View style={s.inMark}>
        <Text style={[s.days, { color: ink }]}>{days || 'new'}</Text>
        <Text style={[s.unit, { color: ink }]}>{!days ? 'today' : days === 1 ? 'day' : 'days'}</Text>
      </View>
    </View>
  )
}

/** Up and away, like a letter being sent. */
function sent() {
  'worklet'
  return {
    initialValues: { opacity: 1, transform: [{ translateX: 0 }, { translateY: 0 }, { rotate: '0deg' }, { scale: 1 }] },
    animations: {
      opacity: withDelay(160, withTiming(0, { duration: 260 })),
      transform: [{ translateX: withTiming(190, { duration: 420 }) }, { translateY: withTiming(-150, { duration: 420 }) }, { rotate: withTiming('14deg', { duration: 420 }) }, { scale: withTiming(0.45, { duration: 420 }) }],
    },
  }
}

/** Someone who is waiting, as a letter on your desk. */
export function Envelope({ person, asking, onOpen, onEdit, onReplied, onNotYet }: { person: Person; /** You just came back from their messages. */ asking: boolean; onOpen: () => void; onEdit: () => void; onReplied: () => void; onNotYet: () => void }) {
  const c = useColors(), width = useWindowDimensions().width - 32, days = daysWaiting(person)
  const more = [person.app, person.about].filter(Boolean).join(' · ')
  return (
    <Animated.View entering={FadeInDown.duration(260)} exiting={sent} layout={LinearTransition.duration(260)} style={[s.letter, { backgroundColor: c.card, borderColor: c.line }]}>
      <Edge width={width} />
      <Pressable accessibilityRole="button" accessibilityLabel={`${person.name}, waiting ${days ? `for ${waited(days)}` : 'since today'}`} accessibilityHint="Changes the details" onPress={onEdit} style={({ pressed }) => [s.front, pressed && { backgroundColor: c.fill }]}>
        <View style={s.who}>
          <Text numberOfLines={2} style={[s.name, { color: c.ink }]}>{person.name}</Text>
          {more !== '' && <Body small soft>{more}</Body>}
        </View>
        <Postmark days={days} turn={-12 + (person.id.charCodeAt(person.id.length - 1) % 9)} />
      </Pressable>
      <View style={[s.actions, { borderTopColor: c.line }]}>
        {asking ? (
          <>
            <Body small soft style={s.grow}>Did you reply?</Body>
            <Small label="Not yet" onPress={onNotYet} />
            <Small main label="Yes" says={`Yes, replied to ${person.name}`} onPress={onReplied} />
          </>
        ) : (
          <>
            <View style={s.grow}>{linkOf(person) && <Small label={`Open ${person.app}`} onPress={onOpen} />}</View>
            <Small main label="Replied" says={`Replied to ${person.name}`} onPress={onReplied} />
          </>
        )}
      </View>
    </Animated.View>
  )
}

function Small({ label, says = label, main, onPress }: { label: string; says?: string; main?: boolean; onPress: () => void }) {
  const c = useColors()
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={says} hitSlop={6} onPress={onPress} style={({ pressed }) => [s.small, main ? { backgroundColor: c.pale } : s.bare, pressed && { opacity: 0.55 }]}>
      {main && <Glyph name="checkmark" size={14} color={c.tint} />}
      <Text style={[s.smallText, { color: c.tint }]}>{label}</Text>
    </Pressable>
  )
}

const s = StyleSheet.create({
  letter: { borderRadius: 14, borderCurve: 'continuous', overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  front: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 18, paddingRight: 10, paddingVertical: 14, minHeight: 100 },
  who: { flex: 1, gap: 3 },
  grow: { flex: 1, alignItems: 'flex-start' },
  name: { fontFamily: SERIF, fontSize: 25, lineHeight: 30, letterSpacing: -0.3 },
  mark: { width: 118, height: 68 },
  inMark: { position: 'absolute', left: 53, top: 3, width: 62, height: 62, alignItems: 'center', justifyContent: 'center' },
  days: { fontFamily: SERIF, fontSize: 21, lineHeight: 23, fontWeight: '600', fontVariant: ['tabular-nums'] },
  unit: { fontSize: 11, lineHeight: 13, fontWeight: '600', letterSpacing: 0.4 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, paddingVertical: 9 },
  small: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 34, paddingHorizontal: 14, borderRadius: 17 },
  bare: { paddingHorizontal: 6 },
  smallText: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
})
