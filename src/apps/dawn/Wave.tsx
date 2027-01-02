import { useCallback, useEffect, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Animated, { useAnimatedProps, useFrameCallback, useReducedMotion, useSharedValue, type FrameInfo, type SharedValue } from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'
import { useColors } from '../../kit/theme'
import { useInk } from './look'

const Bars = Animated.createAnimatedComponent(Path)
/** The room for the bars and how tall one is at your loudest. */
const TALL = 170, HIGH = 160
/** A new bar every so many milliseconds, this far from the last, and how long it takes to grow. */
const STEP = 60, GAP = 6, GROW = 200

/** Your voice as it comes in: a row of bars that glides by evenly, the newest on the right. Quiet is a row of dots. */
export function LiveWave({ width, level, on }: { width: number; /** How loud you are right now, 0 to 1. */ level: SharedValue<number>; on: boolean }) {
  const c = useInk(), still = useReducedMotion(), many = Math.ceil(width / GAP) + 2
  const bars = useSharedValue<number[]>([]), rest = useSharedValue(0), d = useSharedValue('M0 0')
  // Kept the same between draws, or it would start again every second.
  const move = useCallback(({ timeSincePreviousFrame }: FrameInfo) => {
    'worklet'
    const list = bars.get()
    let left = rest.get() + Math.min(200, timeSincePreviousFrame ?? 16)
    for (; left >= STEP; left -= STEP) list.unshift(level.get() ** 1.3 * HIGH)
    while (list.length > many) list.pop()
    rest.set(left)
    const from = width + GAP - (still ? 0 : (left / STEP) * GAP)
    let path = ''
    for (let i = 0; i < many; i++) {
      const grown = still ? 1 : 1 - (1 - Math.min(1, (i * STEP + left) / GROW)) ** 2, half = Math.max(0.3, ((list[i] ?? 0) * grown) / 2), x = (from - i * GAP).toFixed(1)
      path += `M${x} ${(TALL / 2 - half).toFixed(1)}L${x} ${(TALL / 2 + half).toFixed(1)}`
    }
    d.set(path)
  }, [width, many, still, level, bars, rest, d])
  const frame = useFrameCallback(move, false)
  useEffect(() => { frame.setActive(on) }, [on, frame])
  const props = useAnimatedProps(() => ({ d: d.get() }))
  return (
    <View pointerEvents="none" accessibilityElementsHidden>
      <Svg width={width} height={TALL}><Bars animatedProps={props} stroke={c.ink} strokeWidth={3} strokeLinecap="round" fill="none" /></Svg>
      <View style={[s.fade, { backgroundImage: `linear-gradient(to right, ${c.paper} 0%, ${c.paper}00 100%)` }]} />
    </View>
  )
}

const FLAT = Array.from({ length: 40 }, () => 12)
/** A recording you have. It darkens as it plays, and a tap on it goes there. */
export function StillWave({ wave = FLAT, played, onSeek }: { wave?: number[]; /** 0 to 1. */ played: number; onSeek: (to: number) => void }) {
  const c = useColors(), [wide, setWide] = useState(0), list = wave.length ? wave : FLAT
  return (
    <Pressable accessible={false} onLayout={(e) => setWide(e.nativeEvent.layout.width)} onPress={(e) => { if (wide) onSeek(Math.min(1, Math.max(0, e.nativeEvent.locationX / wide))) }} style={s.still}>
      <View pointerEvents="none" style={s.row}>
        {list.map((n, i) => <View key={i} style={{ width: 3, borderRadius: 1.5, height: 3 + (n / 100) ** 1.4 * 33, backgroundColor: (i + 0.5) / list.length <= played ? c.ink : c.faint }} />)}
      </View>
    </Pressable>
  )
}

const s = StyleSheet.create({
  fade: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 90 },
  still: { flex: 1, height: 44, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
})
