import { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated'
import Svg, { ClipPath, Defs, Path, Image as Picture } from 'react-native-svg'
import { sway } from '../../kit/moves'
import { Moving } from '../../kit/Moving'
import { Glyph } from '../../kit/ui'
import type { Kind } from './core'
import { ICON } from './Daily'
import { colorOf, INK, ROUND, SHAPES, useLook } from './look'
import { ME, outer, radius, spot, type Room } from './space'

/** What a finger takes hold of. */
export interface Handle { warm: SharedValue<number>; turn: SharedValue<number> }

const BOX = 1000, MID = BOX / 2, SPRING = { damping: 13, stiffness: 70, mass: 1.1 }
/** Wide at the body, then thin. Stretched to fit. */
const FLARE = 'M0 0C16 27 46 39 120 39.5L120 40.5C46 41 16 53 0 80Z'

function Flare({ color }: { color: string }) {
  return <Svg width={120} height={80} viewBox="0 0 120 80"><Path d={FLARE} fill={color} /></Svg>
}

/** A soft shape, with a face in it when there is one. */
function Shape({ d, fill, face }: { d: string; fill: string; face?: string }) {
  return (
    <Svg width={100} height={100} viewBox="0 0 100 100">
      <Path d={d} fill={fill} />
      {face && <>
        <Defs><ClipPath id="face"><Path d={d} transform="translate(5 5) scale(0.9)" /></ClipPath></Defs>
        <Picture href={{ uri: face }} x={0} y={0} width={100} height={100} preserveAspectRatio="xMidYMid slice" clipPath="url(#face)" />
      </>}
    </Svg>
  )
}

interface Props {
  face?: string
  /** What you ticked for the day it asks about. */ marks: Kind[]
  id: number; name: string; color: number; says: string
  /** Where it goes. */ warm: number; angle: number
  half: number; crowd: number; room: Room
  /** How many days ahead you look. */ ahead: SharedValue<number>
  faded: boolean; still: boolean
  hold: (id: number, handle: Handle | null) => void
  onPress: () => void
}

/** A friend, and what ties them to you. It thins out as they drift, and lets go when they are far. */
export function Blob({ face, marks, id, name, color, says, warm: toWarm, angle, half, crowd, room, ahead, faded, still, hold, onPress }: Props) {
  const c = useLook(), warm = useSharedValue(0.05), turn = useSharedValue(angle), shade = useSharedValue(1), fill = colorOf(color)
  useEffect(() => { warm.value = withSpring(toWarm, SPRING) }, [toWarm, warm])
  useEffect(() => {
    // The short way around.
    const way = Math.atan2(Math.sin(angle - turn.value), Math.cos(angle - turn.value))
    turn.value = withSpring(turn.value + way, SPRING)
  }, [angle, turn])
  useEffect(() => { shade.value = withTiming(faded ? 0.28 : 1, { duration: 260 }) }, [faded, shade])
  useEffect(() => {
    hold(id, { warm, turn })
    return () => hold(id, null)
  }, [id, hold, warm, turn])

  const live = useDerivedValue(() => {
    const w = Math.max(0, warm.value) * Math.pow(2, -ahead.value / half), close = w / (w + 3)
    const p = spot(close, turn.value, outer(turn.value, room))
    return { close, x: p.x, y: p.y, far: Math.hypot(p.x, p.y), r: radius(close, crowd), reach: Math.min(1, close / 0.3), thick: close < 0.2 ? 0 : 1 + 26 * Math.pow(close - 0.2, 1.4) }
  })
  const along = (at: number, back: number, length: number, high: number) => {
    'worklet'
    return { transform: [{ translateX: Math.cos(turn.value) * at }, { translateY: Math.sin(turn.value) * at }, { rotate: `${turn.value + back}rad` }, { scaleX: Math.max(0.001, length) }, { scaleY: Math.max(0.001, high) }] }
  }
  const mine = useAnimatedStyle(() => { const v = live.value; return along(v.far / 4, 0, (v.far / 2 + 1) / 100, v.thick / 10) })
  const theirs = useAnimatedStyle(() => { const v = live.value; return along((v.far * 3) / 4, 0, (v.far / 2 + 1) / 100, v.thick / 10) })
  const myFlare = useAnimatedStyle(() => { const v = live.value, long = Math.max(1, v.far / 2 - ME / 2) * v.reach; return along(ME / 2 + long / 2, 0, long / 120, (ME * (0.5 + v.close)) / 80) })
  const theirFlare = useAnimatedStyle(() => { const v = live.value, long = Math.max(1, v.far / 2 - v.r / 2) * v.reach; return along(v.far - v.r / 2 - long / 2, Math.PI, long / 120, (v.r * 1.55) / 80) })
  const body = useAnimatedStyle(() => { const v = live.value; return { transform: [{ translateX: v.x }, { translateY: v.y }, { scale: v.r / 50 }] } })
  const eyes = useAnimatedStyle(() => ({ transform: [{ translateX: -Math.cos(turn.value) * 15 }, { translateY: -Math.sin(turn.value) * 15 }, { scaleY: Math.min(1, Math.max(0.18, live.value.close * 5 - 0.4)) }] }))
  const label = useAnimatedStyle(() => { const v = live.value; return { transform: [{ translateX: v.x }, { translateY: v.y + (v.y < 0 ? -1 : 1) * (v.r + 12) }] } })
  const look = useAnimatedStyle(() => ({ opacity: shade.value }))

  const slow = 5200 + (id % 5) * 900, by = 1.6 + (id % 3) * 0.7
  return (
    <Animated.View pointerEvents="box-none" style={[s.box, look]}>
      <Moving style={s.box} loop={!still && sway([{ rotate: `${-by}deg` }], [{ rotate: `${by}deg` }], slow, -id * 1300)}>
        <Animated.View style={[s.bar, { backgroundColor: c.me }, mine]} />
        <Animated.View style={[s.bar, { backgroundColor: fill }, theirs]} />
        <Animated.View style={[s.flare, myFlare]}><Flare color={c.me} /></Animated.View>
        <Animated.View style={[s.flare, theirFlare]}><Flare color={fill} /></Animated.View>
        <Animated.View style={[s.body, body]}>
          <Moving style={StyleSheet.absoluteFill} loop={!still && sway([{ rotate: '-12deg' }, { scaleX: 1.04 }, { scaleY: 0.97 }], [{ rotate: '14deg' }, { scaleX: 0.97 }, { scaleY: 1.04 }], 3600 + (id % 4) * 700, -id * 900)}>
            <Shape d={SHAPES[id % SHAPES.length]} fill={fill} face={face} />
          </Moving>
          {!face && <Animated.View style={[s.eyes, eyes]}><View style={s.eye} /><View style={s.eye} /></Animated.View>}
          {marks.length > 0 && <View style={s.marks}>{marks.map((k) => <View key={k} style={[s.mark, { backgroundColor: c.me, borderColor: c.sky }]}><Glyph name={ICON[k]} size={22} color={c.eye} /></View>)}</View>}
        </Animated.View>
        <Animated.View accessible accessibilityRole="button" accessibilityLabel={`${name}. ${says}`} onAccessibilityTap={onPress} style={[s.label, label]}>
          <Text numberOfLines={1} style={[s.name, { color: c.ink }]}>{name}</Text>
        </Animated.View>
      </Moving>
    </Animated.View>
  )
}

/** You, looking at whoever you picked. */
export function Me({ face, at, still, onPress }: { face?: string; at: number | null; still: boolean; onPress: () => void }) {
  const c = useLook(), x = useSharedValue(0), y = useSharedValue(0)
  useEffect(() => {
    x.value = withSpring(at === null ? 0 : Math.cos(at) * 15, SPRING)
    y.value = withSpring(at === null ? 0 : Math.sin(at) * 15, SPRING)
  }, [at, x, y])
  const eyes = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }] }))
  return (
    <View pointerEvents="none" style={s.box}>
      <View accessible accessibilityRole="button" accessibilityLabel="You. Opens what counts for how close someone is" onAccessibilityTap={onPress} style={[s.body, { transform: [{ scale: ME / 50 }] }]}>
        <Moving style={StyleSheet.absoluteFill} loop={!still && sway([{ rotate: '8deg' }, { scaleX: 0.98 }, { scaleY: 1.03 }], [{ rotate: '-10deg' }, { scaleX: 1.03 }, { scaleY: 0.98 }], 4700)}>
          <Shape d={SHAPES[0]} fill={c.me} face={face} />
        </Moving>
        {!face && <Animated.View style={[s.eyes, eyes]}><View style={[s.eye, { backgroundColor: c.eye }]} /><View style={[s.eye, { backgroundColor: c.eye }]} /></Animated.View>}
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  box: { position: 'absolute', left: 0, top: 0, width: BOX, height: BOX },
  bar: { position: 'absolute', left: MID - 50, top: MID - 10, width: 100, height: 20 },
  flare: { position: 'absolute', left: MID - 60, top: MID - 40, width: 120, height: 80 },
  body: { position: 'absolute', left: MID - 50, top: MID - 50, width: 100, height: 100 },
  eyes: { position: 'absolute', left: 30, top: 41, width: 40, height: 18, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 5 },
  eye: { width: 11, height: 18, borderRadius: 6, backgroundColor: INK },
  marks: { position: 'absolute', right: -14, top: -12, flexDirection: 'row' },
  mark: { width: 46, height: 46, borderRadius: 23, borderWidth: 4, marginLeft: -12, alignItems: 'center', justifyContent: 'center' },
  label: { position: 'absolute', left: MID - 60, top: MID - 10, width: 120, height: 20, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: ROUND, fontSize: 14, lineHeight: 18, fontWeight: '700' },
})
export { BOX }
