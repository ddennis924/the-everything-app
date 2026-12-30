import { useMemo } from 'react'
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native'
import Animated, { useReducedMotion } from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'
import { finished, isDone, nameOf, sizeOf, type Card, type Square } from './core/card'
import { blot, fit, LEADING } from './core/draw'
import { NARROW, useInks } from './look'
import { TYPE } from './type'

/** Words in the chunky wood type of old bingo cards. */
export function Big({ text, height, color }: { text: string; height: number; color: string }) {
  let x = 0
  const letters = [...text].map((ch) => {
    const [width, outline] = TYPE[ch] ?? [40, ''], at = x
    x += width
    return { outline, at }
  })
  return (
    <View accessibilityElementsHidden pointerEvents="none">
      <Svg width={(x * height) / 100} height={height * 1.06} viewBox={`0 -3 ${x} 106`}>
        {letters.map((l, i) => <Path key={i} d={l.outline} fill={color} transform={`translate(${l.at} 0)`} />)}
      </Svg>
    </View>
  )
}

/** What the last tap did, so only that part moves. */
export interface Just { /** New for every tap. */ n: number; id: string; /** Places on lines that were just finished, in order. */ lit: number[]; /** Letters earned, by number. */ letters: number[] }

const once = (frames: Record<string, ViewStyle>, ms: number, wait = 0) => ({ animationName: frames, animationDuration: ms, animationDelay: wait, animationFillMode: 'both', animationTimingFunction: 'ease-out' }) as object
/** The dauber comes down, squashes and leaves its ink. */
const LAND = { '0%': { transform: [{ scale: 0.1 }] }, '45%': { transform: [{ scale: 1.16 }] }, '70%': { transform: [{ scale: 0.95 }] }, '100%': { transform: [{ scale: 1 }] } }
const SPLASH = { '0%': { opacity: 0, transform: [{ scale: 0.5 }] }, '30%': { opacity: 0.8, transform: [{ scale: 1 }] }, '100%': { opacity: 0, transform: [{ scale: 1.75 }] } }
const PRESSED = { '0%': { transform: [{ scale: 1 }] }, '35%': { transform: [{ scale: 0.975 }, { rotate: '-0.4deg' }] }, '100%': { transform: [{ scale: 1 }, { rotate: '0deg' }] } }
const LIGHT_UP = { '0%': { transform: [{ scale: 0 }] }, '65%': { transform: [{ scale: 1.08 }] }, '100%': { transform: [{ scale: 1 }] } }

export function Board({ card, width, just, onTap, onHold }: { card: Card; width: number; just: Just | null; onTap: (s: Square) => void; onHold: (s: Square) => void }) {
  const ink = useInks(), still = useReducedMotion(), n = sizeOf(card), side = (width - EDGE * 2) / n
  const lit = useMemo(() => new Set(finished(card).flat()), [card])
  const news = still ? null : just
  return (
    <Animated.View key={news?.n} style={[s.card, { width, height: width, backgroundColor: ink.paper, borderColor: ink.print }, news && once(PRESSED, 260)]}>
      {card.squares.map((q, i) => (
        <Pressable
          key={q.id}
          accessibilityRole="button"
          accessibilityLabel={nameOf(q) ? `${nameOf(q)}, ${progress(q)}` : `Open spot ${i + 1}`}
          accessibilityHint={isDone(q) || !nameOf(q) ? 'Opens it' : 'Inks it'}
          accessibilityActions={[{ name: 'longpress', label: 'Change it' }]}
          onAccessibilityAction={() => onHold(q)}
          onPress={() => onTap(q)}
          onLongPress={() => onHold(q)}
          delayLongPress={350}
          style={({ pressed }) => [s.square, { width: side, height: side, left: (i % n) * side, top: Math.floor(i / n) * side, zIndex: q.id === news?.id ? 2 : 1 }, pressed && s.pressed]}
        >
          <Inside q={q} i={i} side={side} lit={lit.has(i)} fresh={q.id === news?.id} wait={news?.lit.includes(i) ? 240 + news.lit.indexOf(i) * 70 : null} />
        </Pressable>
      ))}
      {Array.from({ length: n - 1 }, (_, i) => (
        <View key={i} pointerEvents="none" style={[StyleSheet.absoluteFill, s.rules]}>
          <View style={[s.rule, { left: (i + 1) * side - RULE / 2, top: 0, bottom: 0, width: RULE, backgroundColor: ink.print }]} />
          <View style={[s.rule, { top: (i + 1) * side - RULE / 2, left: 0, right: 0, height: RULE, backgroundColor: ink.print }]} />
        </View>
      ))}
    </Animated.View>
  )
}

export const progress = (q: Square) => (q.free ? 'free' : q.target > 1 ? `${amount(q.count)} of ${amount(q.target)}` : isDone(q) ? 'done' : 'not done')
const amount = (n: number) => n.toLocaleString('en-US')

function Inside({ q, i, side, lit, fresh, wait }: { q: Square; i: number; side: number; lit: boolean; fresh: boolean; wait: number | null }) {
  const ink = useInks(), done = isDone(q), counts = q.target > 1 && !q.free
  // The more of it is done, the bigger the blot: by its area, so half looks like half.
  const share = done ? 1 : q.text && q.count > 0 ? Math.max(0.12, Math.min(1, q.count / q.target)) : 0
  const shape = useMemo(() => blot(i * 2.3 + 1, 44 * Math.sqrt(share)), [i, share])
  const color = lit ? ink.onLit : ink.print, foot = counts ? side * 0.2 : 0, room = side - 8
  const size = fit(nameOf(q), room, side - 10 - foot, side * 0.25)
  return (
    <>
      {lit && <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: ink.lit }, wait !== null && once(LIGHT_UP, 340, wait)]} />}
      {share > 0 && !q.free && (
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${(i * 47) % 360}deg` }] }]}>
          <Animated.View style={[StyleSheet.absoluteFill, fresh && once(LAND, 420)]}>
            <Svg width="100%" height="100%" viewBox="0 0 100 100">
              <Path d={shape} fill={lit ? ink.both : ink.blot} />
              {/* Ink dries darker at its edge. */}
              <Path d={shape} fill="none" stroke={lit ? ink.bothRim : ink.rim} strokeOpacity={0.55} strokeWidth={2.4} />
            </Svg>
          </Animated.View>
        </Animated.View>
      )}
      {fresh && <Animated.View style={[s.splash, { borderColor: ink.rim, borderRadius: side }, once(SPLASH, 480, 90)]} />}
      {q.free && !q.text ? (
        <Big text="FREE" height={side * 0.21} color={color} />
      ) : (
        <Text allowFontScaling={false} style={[s.words, nameOf(q) ? { color, fontSize: size, lineHeight: size * LEADING } : { color: ink.faded, fontSize: side * 0.3 }]}>{nameOf(q) || '+'}</Text>
      )}
      {counts && (
        <Text allowFontScaling={false} style={[s.count, { color, fontSize: side * 0.165, lineHeight: side * 0.2 }]}>
          {`${amount(q.count)}/${amount(q.target)}`}
        </Text>
      )}
    </>
  )
}

const ROLL = { '0%': { transform: [{ translateX: 260 }, { rotate: '720deg' }] }, '70%': { transform: [{ translateX: -7 }, { rotate: '-16deg' }] }, '100%': { transform: [{ translateX: 0 }, { rotate: '0deg' }] } }
/** The year, and a letter of BINGO for each of the first five lines. A new one rolls in like a ball from the cage. */
export function Top({ year, lines, just }: { year: number; lines: number; just: Just | null }) {
  const ink = useInks(), still = useReducedMotion()
  return (
    <View style={s.top}>
      <View accessible accessibilityRole="header" accessibilityLabel={String(year)}>
        <Big text={String(year)} height={34} color={ink.print} />
      </View>
      <View accessible accessibilityLabel={`${Math.min(5, lines)} of 5 letters of bingo`} style={s.balls}>
        {[...'BINGO'].map((letter, i) => {
          const have = i < lines, fill = [ink.rim, ink.both, ink.rim, ink.both, ink.rim][i]
          return (
            <View key={letter} style={[s.ball, s.hole, { borderColor: ink.faded }]}>
              {have ? (
                <Animated.View key={just?.letters.includes(i) ? just.n : 'old'} style={[s.ball, { backgroundColor: fill }, !still && just?.letters.includes(i) && once(ROLL, 800, 500 + just.letters.indexOf(i) * 160)]}>
                  <View style={s.face}>
                    <Big text={letter} height={12} color="#1c2a8c" />
                  </View>
                </Animated.View>
              ) : (
                <Big text={letter} height={13} color={ink.faded} />
              )}
            </View>
          )
        })}
      </View>
    </View>
  )
}

const EDGE = 2.5, RULE = 1.5, BALL = 36
const s = StyleSheet.create({
  card: { borderRadius: 16, borderCurve: 'continuous', borderWidth: EDGE, overflow: 'hidden' },
  square: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  pressed: { transform: [{ scale: 0.94 }] },
  rules: { zIndex: 3 },
  rule: { position: 'absolute' },
  splash: { position: 'absolute', left: '12%', right: '12%', top: '12%', bottom: '12%', borderWidth: 3 },
  words: { fontFamily: NARROW, textAlign: 'center', paddingHorizontal: 4 },
  count: { fontFamily: NARROW, textAlign: 'center', fontVariant: ['tabular-nums'] },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  balls: { flexDirection: 'row', gap: 4 },
  ball: { width: BALL, height: BALL, borderRadius: BALL / 2, alignItems: 'center', justifyContent: 'center' },
  hole: { borderWidth: 1.5 },
  face: { width: 25, height: 25, borderRadius: 13, backgroundColor: '#fffdf6', alignItems: 'center', justifyContent: 'center' },
})
