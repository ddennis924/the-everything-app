import { useEffect } from 'react'
import { Image, StyleSheet, Text, View, type ViewStyle } from 'react-native'
import Animated, { FadeIn, makeMutable, useAnimatedStyle, useDerivedValue, withTiming, type SharedValue } from 'react-native-reanimated'
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg'
import { loop, sway } from '../../kit/moves'
import { Moving } from '../../kit/Moving'
import { Glyph } from '../../kit/ui'
import { CALM } from './calm'
import type { Kind } from './core'
import { Face } from './Face'
import { ICON, INK, useSky } from './glass'
import { usePicture } from './pictures'
import { colorOf, Someone } from './Someone'
import { INNER, outer, radius, spot, type Room } from './space'
import { corona, CORONA } from './worlds'

// You are the star: small and warm, with thin light around it. A friend floats around you, lit from your side.
// Further away, less of your light reaches them.

/** Where a friend is right now. A finger can take hold of it. */
export interface Handle { warm: SharedValue<number>; turn: SharedValue<number>; size: SharedValue<number> }
export const newHandle = (angle: number): Handle => ({ warm: makeMutable(0.05), turn: makeMutable(angle), size: makeMutable(1) })

export const BOX = 1000
const MID = BOX / 2
/** What a planet's movement counts from. How big it is drawn is up to how big it is seen. */
const R = 44
/** From one dot of a trail to the next. */
const GAP = 9

interface Props {
  id: number; name: string; /** What is written under them. */ label: string; color: number; face?: string; handle: Handle
  /** Where it belongs. */ warm: number; angle: number
  /** How much closer they came in a month. Less than 0 is further away. */ drift: number
  /** They are drifting away, and not only quiet for a bit. */ apart: boolean
  /** The app points them out. */ called: boolean
  /** How big next to its usual size. */ grown: number
  /** How close you look. It is drawn for that size, so it stays sharp. */ lens: number
  /** What you ticked for the day it asks about. */ marks: Kind[]
  half: number; crowd: number; room: Room
  /** How many days ahead you look. */ ahead: SharedValue<number>
  still: boolean
  says: string
  onPress: () => void
}

export function Planet({ id, name, label, color, face, handle: h, warm, angle, drift, apart, called, grown, lens, marks, half, crowd, room, ahead, still, says, onPress }: Props) {
  const c = useSky(), own = colorOf(color), { turn } = h
  // Drawn about as big as it is seen. In steps, so it isn't drawn again for every small change.
  const big = Math.max(20, Math.ceil((radius(warm / (warm + 3), crowd) * 2 * grown * lens) / 4) * 4), mid = big / 2, ring = 5 * lens
  useEffect(() => { h.warm.value = withTiming(warm, CALM) }, [warm, h])
  useEffect(() => {
    // The short way around.
    h.turn.value = withTiming(h.turn.value + Math.atan2(Math.sin(angle - h.turn.value), Math.cos(angle - h.turn.value)), CALM)
  }, [angle, h])
  useEffect(() => { h.size.value = withTiming(grown, CALM) }, [grown, h])

  const live = useDerivedValue(() => {
    const w = Math.max(0, h.warm.value) * Math.pow(2, -ahead.value / half), close = w / (w + 3), p = spot(close, turn.value, outer(turn.value, room))
    return { x: p.x, y: p.y, r: radius(close, crowd) * h.size.value }
  })
  // Coming closer has a tail of light behind it. Drifting away leaves dots on the side they came from.
  const long = Math.min(90, Math.max(0, drift) * 240)
  const path = useAnimatedStyle(() => { const v = live.value; return { transform: [{ translateX: v.x }, { translateY: v.y }, { rotate: `${turn.value + Math.PI}rad` }, { translateX: v.r }] } })
  const tail = useAnimatedStyle(() => {
    const v = live.value, full = v.r + long
    return { transform: [{ translateX: v.x }, { translateY: v.y }, { rotate: `${turn.value}rad` }, { translateX: full / 2 }, { scaleX: full / 100 }, { scaleY: (v.r * 1.3) / 60 }] }
  })
  const body = useAnimatedStyle(() => { const v = live.value; return { transform: [{ translateX: v.x }, { translateY: v.y }, { scale: v.r / R }] } })
  const under = useAnimatedStyle(() => { const v = live.value; return { transform: [{ translateX: v.x }, { translateY: v.y + v.r + 10 }] } })
  const corner = useAnimatedStyle(() => { const v = live.value; return { transform: [{ translateX: v.x + v.r * 0.72 }, { translateY: v.y - v.r * 0.72 }] } })

  // Each one drifts a little along its own orbit.
  const edge = outer(angle, room), close = warm / (warm + 3), a = spot(close, angle - 0.01, edge), b = spot(close, angle + 0.01, edge), far = Math.hypot(b.x - a.x, b.y - a.y) || 1, go = { x: ((b.x - a.x) / far) * 3, y: ((b.y - a.y) / far) * 3 }
  // The more someone drifted, the more dots, as far as there is room between the two of you.
  const free = INNER + (1 - close) * (edge - INNER) - radius(close, crowd) - SUN - 8, dots = apart ? Math.max(2, Math.min(8, Math.round(-drift * 36), Math.floor(free / GAP))) : 0
  return (
    <Moving pointerEvents="none" style={s.box} loop={!still && sway([{ translateX: -go.x }, { translateY: -go.y }], [{ translateX: go.x }, { translateY: go.y }], 16000 + (id % 5) * 2000, -id * 2300)}>
      {long > 10 && <Animated.View style={[s.tail, tail]}>
        <Svg width={100} height={60} viewBox="0 0 100 60">
          <Defs><LinearGradient id={`t${id}`} x1="0" y1="0" x2="1" y2="0"><Stop offset="0.25" stopColor={own} stopOpacity={0.4} /><Stop offset="1" stopColor={own} stopOpacity={0} /></LinearGradient></Defs>
          <Path d="M0 0C38 3 70 20 100 30C70 40 38 57 0 60Z" fill={`url(#t${id})`} />
        </Svg>
      </Animated.View>}
      {dots > 0 && <Animated.View style={[s.path, path]}>
        {/* A slow light runs along them, the way the friend went. Only the light changes, nothing moves. */}
        {Array.from({ length: dots }, (_, i) => (
          <View key={i} style={[s.dot, { left: 5 + i * GAP, opacity: 1 - (i / dots) * 0.45 }]}>
            <Moving style={[s.spark, { backgroundColor: own, opacity: 0.75 }]} loop={!still && loop({ '0%': { transform: [{ scale: 1 }], opacity: 0.35 }, '18%': { transform: [{ scale: 1 }], opacity: 1 }, '50%': { transform: [{ scale: 1 }], opacity: 0.35 }, '100%': { transform: [{ scale: 1 }], opacity: 0.35 } }, 4200, 'ease-in-out', -i * 260)} />
          </View>
        ))}
      </Animated.View>}
      <Animated.View style={[s.planet, body]}>
        {/* Turns the size it is drawn at into the one that moves, in the same step, so nobody flickers when it changes. */}
        <View style={{ position: 'absolute', left: R - mid, top: R - mid, width: big, height: big, transform: [{ scale: (R * 2) / big }] }}>
        {called && <Animated.View entering={FadeIn.duration(CALM.duration)} style={[s.halo, { borderColor: own, left: -ring, top: -ring, right: -ring, bottom: -ring, borderRadius: mid + ring, borderWidth: lens }]} />}
        <View style={[s.light, { left: -mid, top: -mid, width: big * 2, height: big * 2, backgroundImage: `radial-gradient(circle at 50% 50%, ${own}33 0%, ${own}1a 32%, ${own}00 60%)` } as ViewStyle]} />
        <Someone id={id} color={color} face={face} size={big} close={close} angle={angle} still={still} />
        </View>
      </Animated.View>
      <Animated.View accessible accessibilityRole="button" accessibilityLabel={`${name}. ${says}`} onAccessibilityTap={onPress} style={[s.tag, under]}>
        <Text numberOfLines={1} style={[s.name, { color: c.ink }, crowd < 1 && s.less]}>{label}</Text>
      </Animated.View>
      {marks.length > 0 && <Animated.View style={[s.marks, corner]}>{marks.map((k) => <View key={k} style={[s.mark, { backgroundColor: c.on }]}><Glyph name={ICON[k]} size={12} color={c.onInk} /></View>)}</Animated.View>}
    </Moving>
  )
}

/** You, the star in the middle. */
export function Star({ face, onPress }: { face?: string; onPress: () => void }) {
  const light = usePicture('corona', () => corona(260))
  return (
    <View pointerEvents="none" style={s.box}>
      {light && <Image source={{ uri: light }} style={s.corona} />}
      <View accessible accessibilityRole="button" accessibilityLabel="You. Opens your settings and what counts" onAccessibilityTap={onPress} style={[s.me, GLOW]}>
        {face ? <><Face uri={face} size={SUN * 2 - 2} /><View style={[s.mine, s.over, EDGE]} /></> : <Text style={s.you}>You</Text>}
      </View>
    </View>
  )
}
// A face in front of the light is darker toward its edge.
const EDGE = { backgroundImage: 'radial-gradient(circle at 50% 50%, rgba(40,22,14,0) 0%, rgba(40,22,14,0.04) 46%, rgba(40,22,14,0.5) 70%)' } as ViewStyle
const GLOW = { backgroundImage: 'radial-gradient(circle at 50% 46%, #f0d2a8 0%, #dfae7c 38%, #b97d5c 70%)' } as ViewStyle
/** How big the star looks. You can touch a little around it, too. */
const SUN = 29

const s = StyleSheet.create({
  box: { position: 'absolute', left: 0, top: 0, width: BOX, height: BOX },
  tail: { position: 'absolute', left: MID - 50, top: MID - 30, width: 100, height: 60 },
  planet: { position: 'absolute', left: MID - R, top: MID - R, width: R * 2, height: R * 2 },
  path: { position: 'absolute', left: MID, top: MID, width: 0, height: 0 },
  dot: { position: 'absolute', top: -2, width: 4, height: 4 },
  spark: { width: 4, height: 4, borderRadius: 2 },
  halo: { position: 'absolute', opacity: 0.8 },
  light: { position: 'absolute' },
  tag: { position: 'absolute', left: MID - 60, top: MID - 9, width: 120, height: 18, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 13, lineHeight: 17, fontWeight: '400', opacity: 0.88 },
  less: { fontSize: 12, lineHeight: 15 },
  marks: { position: 'absolute', left: MID - 40, top: MID - 13, width: 80, height: 26, flexDirection: 'row', justifyContent: 'center' },
  mark: { width: 26, height: 26, borderRadius: 13, marginHorizontal: -3, alignItems: 'center', justifyContent: 'center' },
  corona: { position: 'absolute', left: MID - SUN * CORONA, top: MID - SUN * CORONA, width: SUN * CORONA * 2, height: SUN * CORONA * 2 },
  me: { position: 'absolute', left: MID - SUN, top: MID - SUN, width: SUN * 2, height: SUN * 2, borderRadius: SUN, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  mine: { width: SUN * 2 - 2, height: SUN * 2 - 2, borderRadius: SUN - 1 },
  over: { position: 'absolute' },
  you: { fontSize: 15, lineHeight: 20, fontWeight: '500', color: INK },
})
