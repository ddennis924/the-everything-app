import { router, useIsFocused } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { useReducedMotion } from 'react-native-reanimated'
import { SvgXml } from 'react-native-svg'
import { dollars } from '../../kit/text'
import { SERIF, useColors, useDark } from '../../kit/theme'
import type { Drinker } from './core/drinkers'
import { INCOME } from './core/spending'
import { AT, BASE, cloud, CLOUD, drinker, glassPipe, paint, park, pipeWater, shape, swimmer, SWIMMER, WAVE, waves, type Mood, type Paint } from './pipeArt'

/** Names short enough to stand under a character. */
const SHORT: Record<string, string> = { housing: 'Housing', utilities: 'Utilities', dining: 'Eating out', transport: 'Transport', loans: 'Loans', home: 'Home', personal: 'Self care', services: 'Services', cash: 'Cash', rest: 'The rest' }
/** Where they stand, biggest first. Two rows, so five fit side by side. */
const SPOTS = [{ x: 64, near: true }, { x: 289, near: true }, { x: 148, near: false }, { x: 197, near: true }, { x: 250, near: false }]

/** Turns drawing units into a spot on this screen. */
type Fit = (x: number, y: number, w: number, h: number) => ViewStyle & { width: number; height: number }
type Moves = NonNullable<ViewStyle['transform']>

const loop = (frames: Record<string, { transform: Moves; opacity?: number }>, ms: number, how: 'linear' | 'ease-in' | 'ease-in-out' = 'linear', delay = 0) =>
  ({ animationName: frames, animationDuration: ms, animationDelay: delay, animationIterationCount: 'infinite', animationTimingFunction: how }) as object
/** There and back again. */
const sway = (rest: object[], far: object[], ms: number, delay = 0) => loop({ '0%': { transform: rest as Moves }, '50%': { transform: far as Moves }, '100%': { transform: rest as Moves } }, ms, 'ease-in-out', delay)

const Art = ({ xml, style }: { xml: string; style: StyleProp<ViewStyle> }) => (
  <View pointerEvents="none" style={style}>
    <SvgXml xml={xml} width="100%" height="100%" />
  </View>
)

/** Light dashes sliding along running water. */
function Dashes({ box, k, p, across = false, moving }: { box: ReturnType<Fit>; k: number; p: Paint; /** Runs to the right, not down. */ across?: boolean; moving: boolean }) {
  if (box.width < 1 || box.height < 1) return null
  const LOOP = 72, [long, wide] = across ? [box.width / k, box.height / k] : [box.height / k, box.width / k]
  const lanes = Math.max(1, Math.min(3, Math.round(wide / 9)))
  const to = (n: number) => ({ transform: [across ? { translateX: n } : { translateY: n }] as Moves })
  return (
    <View pointerEvents="none" style={[box, styles.clip]}>
      <Animated.View style={[StyleSheet.absoluteFill, moving && loop({ '0%': to(0), '100%': to(LOOP * k) }, across ? 1400 : 560)]}>
        {Array.from({ length: lanes * (Math.ceil(long / LOOP) + 1) }, (_, i) => {
          const lane = i % lanes, along = (Math.floor(i / lanes) - 1) * LOOP + lane * 29, side = (wide * (lane + 0.5)) / lanes - 1.2
          const [left, top, width, height] = across ? [along, side, 20, 2.4] : [side, along, 2.4, 20 - lane * 4]
          return <View key={i} style={[styles.dash, { left: left * k, top: top * k, width: width * k, height: height * k, backgroundColor: p.shine }]} />
        })}
      </Animated.View>
    </View>
  )
}

/** Drops that swell at a crack, let go and fall. */
function Drip({ fit, k, p, x, fall, size, count, moving }: { fit: Fit; k: number; p: Paint; x: number; /** How far down, in drawing units. */ fall: number; size: number; count: number; moving: boolean }) {
  const ms = 1350
  return Array.from({ length: count }, (_, i) => {
    const at = (y: number, scale: number) => [{ translateY: y * k }, { scale }, { rotate: '45deg' }] as Moves
    return (
      <Animated.View
        key={i}
        pointerEvents="none"
        style={[
          fit(x - size / 2, BASE + 5, size, size),
          styles.drop,
          { borderRadius: size * k, borderTopLeftRadius: 1, backgroundColor: p.water },
          moving
            ? loop({ '0%': { opacity: 1, transform: at(0, 0.1) }, '35%': { opacity: 1, transform: at(3, 1) }, '96%': { opacity: 1, transform: at(fall, 1) }, '100%': { opacity: 0, transform: at(fall, 0.4) } }, ms, 'ease-in', (-i * ms) / count)
            : { transform: at((fall * (i + 0.4)) / count, 1) },
        ]}
      />
    )
  })
}

/** Drops flying off someone who is getting more than planned. */
function Splash({ fit, p, x, y, moving }: { fit: Fit; p: Paint; x: number; y: number; moving: boolean }) {
  return [-1, 1, -1, 1, -1, 1].map((side, i) => {
    const size = 5 + (i % 3) * 1.5, out = side * (14 + i * 5)
    const at = (dx: number, dy: number) => [{ translateX: dx }, { translateY: dy }] as Moves
    return (
      <Animated.View
        key={i}
        pointerEvents="none"
        style={[
          fit(x + side * 14 - size / 2, y - 4, size, size),
          { borderRadius: size, backgroundColor: p.water },
          moving
            ? loop({ '0%': { opacity: 1, transform: at(0, 0) }, '35%': { opacity: 1, transform: at(out * 0.5, -16) }, '100%': { opacity: 0, transform: at(out, 58) } }, 950, 'linear', -i * 160)
            : { transform: at(out * 0.5, -12 + i * 4) },
        ]}
      />
    )
  })
}

/**
 * The month as a cartoon. Your money comes in through a leaky pipe, spending drinks from the cracks,
 * and whatever is left runs into the pool, which holds your savings.
 */
export function Pipe({ list, income, kept, saved, labels, month, when }: {
  list: Drinker[]
  income: number
  kept: number
  /** Everything saved, today. Null when no account is known. */ saved: number | null
  labels: Record<string, string>
  month: string
  /** "so far in December" */ when: string
}) {
  const c = useColors()
  const p = paint(useDark())
  const window = useWindowDimensions()
  const [across, setAcross] = useState(window.width)
  const still = useReducedMotion()
  const moving = useIsFocused() && !still

  // Wide screens get more park at the sides, not a giant drawing.
  const k = Math.min(across / 390, 1.25), width = across / k, left = -(width - 390) / 2
  const at = useMemo(() => ({ left, width, height: AT.end }), [left, width])
  const fit: Fit = (x, y, w, h) => ({ position: 'absolute', left: (x - left) * k, top: y * k, width: w * k, height: h * k })
  const whole = fit(left, 0, width, AT.end)

  const spent = list.reduce((n, d) => n + d.spent, 0)
  const total = Math.max(1, income, spent)
  const most = Math.max(1, ...list.map((d) => d.spent))
  const people = list
    .map((d, i) => {
      const { x, near } = SPOTS[i], used = d.planned === null ? null : d.planned ? d.spent / d.planned : 2
      const mood: Mood = used !== null && used > 1.005 ? 'over' : used !== null && used > 0.97 ? 'full' : 'thirsty'
      return { ...d, x, near, y: near ? AT.near : AT.far, size: Math.sqrt(d.spent / most), used, mood, leak: (d.spent / total) * AT.bore * 1.3, label: SHORT[d.id] ?? labels[d.id] ?? d.id }
    })
    .sort((a, b) => a.x - b.x)
  // When more goes out than comes in, the pipe still holds what the leaks need.
  const start = Math.max(income, spent) / total
  let flow = start
  const after = people.map((d) => ({ x: d.x, flow: (flow = Math.max(0, flow - d.spent / total)) }))
  const drain = kept < total * 0.005 ? 0 : Math.max(3, Math.min(AT.drainBore, (kept / total) * AT.bore * 1.3))
  const dry = saved !== null && saved < 1
  const deep = (f: number) => f * AT.bore * 0.94

  const scene = useMemo(() => park(p, at), [p, at])
  const sea = useMemo(() => waves(p, Math.ceil(width / WAVE + 1) * WAVE, AT.end - AT.surface + 8), [p, width])
  const puff = useMemo(() => cloud(p), [p])
  const open = (lines: string[], title: string) => router.push({ pathname: '/bucketwise/expenses', params: { lines: lines.join(','), month, title } })

  const row = (near: boolean) => people.filter((d) => d.near === near).map((d) => {
    const s = shape(d.size), mouth = d.y + s.mouthY, gush = d.leak >= 5
    return (
      <View key={d.id} pointerEvents="box-none" style={StyleSheet.absoluteFill}>
        <Animated.View pointerEvents="none" style={[fit(d.x + s.box.x, d.y + s.box.y, s.box.w, s.box.h), { transformOrigin: 'bottom' }, moving && sway([{ scaleX: 1 }, { scaleY: 1 }], [{ scaleX: 1.04 }, { scaleY: 0.965 }], 760, -d.x * 7)]}>
          <SvgXml xml={drinker(p, d.id, d.size, d.mood, d.used)} width="100%" height="100%" />
        </Animated.View>
        {gush && (
          <>
            <View pointerEvents="none" style={[fit(d.x - d.leak / 2, BASE + 4, d.leak, mouth + 3 - BASE), { backgroundColor: p.water }]} />
            <Dashes box={fit(d.x - d.leak / 2, BASE + 6, d.leak, mouth - BASE - 4)} k={k} p={p} moving={moving} />
            <View pointerEvents="none" style={[fit(d.x - d.leak / 2 - 4, mouth + 1, d.leak + 8, 6), styles.round, { backgroundColor: p.shine }]} />
            <Drip fit={fit} k={k} p={p} x={d.x + d.leak / 2 + 7} fall={mouth - BASE - 6} size={5} count={1} moving={moving} />
          </>
        )}
        {!gush && <Drip fit={fit} k={k} p={p} x={d.x} fall={mouth - BASE - 6} size={6 + d.leak} count={d.leak > 2 ? 3 : 2} moving={moving} />}
        {d.mood === 'over' && <Splash fit={fit} p={p} x={d.x} y={mouth} moving={moving} />}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${d.label}, ${dollars(d.spent)}${d.planned === null ? '' : ` of ${dollars(d.planned)} planned`}`}
          accessibilityHint="Shows what is in it"
          onPress={() => open(d.lines, d.id === 'rest' ? 'Everything else' : labels[d.id] ?? d.label)}
          style={({ pressed }) => [fit(d.x - Math.max(44, s.w / 2), d.y - s.h, Math.max(88, s.w), s.h + 50), styles.tap, pressed && { opacity: 0.6 }]}
        >
          <Text maxFontSizeMultiplier={1.15} numberOfLines={1} style={[styles.name, { color: p.text }]}>
            {d.label}
          </Text>
          <Text maxFontSizeMultiplier={1.15} numberOfLines={1} style={[styles.amount, d.mood === 'over' ? { color: p.over, fontWeight: '800' } : { color: p.text }]}>
            {dollars(d.spent)}
          </Text>
        </Pressable>
      </View>
    )
  })

  return (
    <View style={[styles.scene, { height: AT.end * k }]} onLayout={({ nativeEvent: { layout } }) => layout.width > 0 && setAcross(layout.width)}>
      {/* The sky also fills the space behind the glass bar, and what you see when you pull the page down. */}
      <View style={[styles.sky, { backgroundColor: p.sky }]} />
      <View style={[StyleSheet.absoluteFill, { bottom: (AT.end - AT.far) * k, backgroundImage: `linear-gradient(to bottom, ${p.sky}, ${p.skyLow})` }]} />
      {[{ x: 214, y: 14, s: 0.9 }, { x: 44, y: 150, s: 1 }, { x: 262, y: 168, s: 0.8 }].map((q, i) => (
        <Animated.View key={i} pointerEvents="none" style={[fit(q.x, q.y, CLOUD.w * q.s, CLOUD.h * q.s), moving && sway([{ translateX: -10 }], [{ translateX: 14 }], 13000 + i * 4000, -i * 5000)]}>
          <SvgXml xml={puff} width="100%" height="100%" />
        </Animated.View>
      ))}
      <Art xml={scene} style={whole} />
      <Pressable accessibilityRole="button" accessibilityLabel={`Money in, ${dollars(income)}`} onPress={() => open(Object.keys(INCOME), 'Money in')} style={({ pressed }) => [fit(20, 0, 190, 62), styles.in, pressed && { opacity: 0.6 }]}>
        <Text maxFontSizeMultiplier={1.15} style={[styles.label, { color: p.text }]}>Money in</Text>
        <Text maxFontSizeMultiplier={1.15} style={[styles.inValue, { color: p.text }]}>{dollars(income)}</Text>
      </Pressable>
      {row(false)}
      {row(true)}

      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {!dry && (
          <View style={[fit(left, AT.surface - 7, width, AT.end - AT.surface + 8), styles.clip]}>
            <Animated.View style={[{ width: Math.ceil(width / WAVE + 1) * WAVE * k, height: '100%' }, moving && loop({ '0%': { transform: [{ translateX: -WAVE * k }] }, '100%': { transform: [{ translateX: 0 }] } }, 3400)]}>
              <SvgXml xml={sea} width="100%" height="100%" />
            </Animated.View>
          </View>
        )}
        <Animated.View style={[fit(132 - SWIMMER.w / 2, AT.surface + (dry ? 26 : 4) - SWIMMER.line, SWIMMER.w, SWIMMER.h), moving && !dry && sway([{ translateY: 0 }, { rotate: '-2deg' }], [{ translateY: 4 }, { rotate: '3deg' }], 2800)]}>
          <SvgXml xml={swimmer(p, dry ? 'dry' : kept < -0.5 ? 'worried' : 'good')} width="100%" height="100%" />
        </Animated.View>
        {drain > 0 && (
          <>
            <View style={[fit(AT.drain - drain / 2, BASE - 6, drain, AT.surface - BASE + 8), { backgroundColor: p.water }]} />
            <Dashes box={fit(AT.drain - drain / 2, BASE + 6, drain, AT.surface - BASE - 6)} k={k} p={p} moving={moving} />
            <Animated.View style={[fit(AT.drain - drain / 2 - 9, AT.surface - 2, drain + 18, 8), styles.round, { backgroundColor: p.shine }, moving && sway([{ scaleX: 1 }], [{ scaleX: 1.18 }], 620)]} />
          </>
        )}
        <Art xml={pipeWater(p, at, start, after)} style={fit(left, 0, width, AT.pool)} />
        {[{ x: left - 10, flow: start }, ...after].map((s, i, all) => {
          const from = s.x + (i ? 16 : 0), to = (all[i + 1]?.x ?? AT.drain - 6) - (all[i + 1] ? 20 : 0), h = deep(all[i].flow) - 3
          return h > 4 && to - from > 8 && <Dashes key={i} box={fit(from, BASE - h, to - from, h)} k={k} p={p} across moving={moving} />
        })}
        <Art xml={glassPipe(p, at, people.map((d) => ({ x: d.x, width: d.leak })))} style={whole} />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[saved !== null && `Net savings, ${dollars(saved)}`, `${dollars(kept)} ${when}`].filter(Boolean).join('. ')}
        accessibilityHint="Shows your accounts"
        onPress={() => router.navigate('/bucketwise/accounts')}
        style={({ pressed }) => [fit(20, AT.surface + 22, 350, 74), styles.pool, pressed && { opacity: 0.6 }]}
      >
        <View style={styles.saved}>
          {saved !== null && (
            <>
              <Text maxFontSizeMultiplier={1.15} style={[styles.label, { color: p.text }]}>Net savings</Text>
              <Text adjustsFontSizeToFit maxFontSizeMultiplier={1.15} numberOfLines={1} style={[styles.savedValue, { color: p.text }]}>
                {dollars(saved)}
              </Text>
            </>
          )}
        </View>
        <View style={styles.net}>
          <Text maxFontSizeMultiplier={1.15} style={[styles.netValue, { color: p.text }]}>{`${kept > 0.5 ? '+' : ''}${dollars(kept)}`}</Text>
          <Text maxFontSizeMultiplier={1.15} style={[styles.when, { color: p.text }]}>{when}</Text>
        </View>
      </Pressable>
      <View pointerEvents="none" style={[styles.page, { backgroundColor: c.page }]} />
    </View>
  )
}

const styles = StyleSheet.create({
  // Cancels the page's own margins, so the scene runs edge to edge.
  scene: { marginHorizontal: -16, marginTop: -16, marginBottom: -28 },
  sky: { position: 'absolute', left: 0, right: 0, top: -700, height: 702 },
  clip: { overflow: 'hidden' },
  dash: { position: 'absolute', borderRadius: 2 },
  round: { borderRadius: 8 },
  drop: { borderCurve: 'circular' },
  tap: { alignItems: 'center', justifyContent: 'flex-end' },
  name: { fontSize: 14, lineHeight: 17, fontWeight: '700', width: 96, textAlign: 'center' },
  amount: { fontSize: 14, lineHeight: 17, fontWeight: '500', width: 96, textAlign: 'center', fontVariant: ['tabular-nums'] },
  label: { fontSize: 15, lineHeight: 19, fontWeight: '600' },
  in: { justifyContent: 'flex-end', paddingBottom: 6 },
  inValue: { fontFamily: SERIF, fontSize: 30, lineHeight: 36, letterSpacing: -0.5 },
  pool: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 },
  saved: { flex: 1 },
  savedValue: { fontFamily: SERIF, fontSize: 48, lineHeight: 55, letterSpacing: -1 },
  net: { alignItems: 'flex-end', paddingBottom: 6 },
  netValue: { fontFamily: SERIF, fontSize: 24, lineHeight: 29, letterSpacing: -0.3 },
  when: { fontSize: 14, lineHeight: 18, fontWeight: '500' },
  // The page slides over the end of the pool, like a sheet.
  page: { position: 'absolute', left: 0, right: 0, bottom: -4, height: 30, borderTopLeftRadius: 30, borderTopRightRadius: 30, borderCurve: 'continuous' },
})
