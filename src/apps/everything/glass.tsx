import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect'
import { useEffect, useState, type ReactNode } from 'react'
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg'
import { loop } from '../../kit/moves'
import { Moving } from '../../kit/Moving'
import { useDark } from '../../kit/theme'
import { hourNow, lightsAt } from './horizon'
import { blend } from './Someone'

// The look of Orbit: clean black space with only stars and a horizon in it, soft small aliens, thin white type, and the iPhone's own glass.
// Space is dark in both modes, so the glass is told to be dark as well. Glass is never see-through itself, and never lies on other glass.

const SPACE = {
  sky: '#050507', ink: '#ffffff', soft: '#b9b9c4', fill: 'rgba(255,255,255,0.12)',
  on: '#ffffff', onInk: '#08080b', plain: 'rgba(24,24,30,0.95)', edge: 'rgba(255,255,255,0.16)',
}
export const useSky = () => SPACE

/** What is written on white. */
export const INK = SPACE.onInk
export const ICON = { seen: 'person.2.fill', call: 'phone.fill', text: 'message.fill' } as const

/** A piece of the iPhone's own glass. Older iPhones get a plain pane instead. */
export function Glass({ clear, style, children }: { /** Bends more of what is behind it, and is harder to read on. */ clear?: boolean; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  if (isLiquidGlassAvailable()) return <GlassView colorScheme="dark" glassEffectStyle={clear ? 'clear' : 'regular'} style={style}>{children}</GlassView>
  return <View style={[{ backgroundColor: clear ? SPACE.fill : SPACE.plain, borderWidth: 1, borderColor: SPACE.edge }, style]}>{children}</View>
}
/** A button made of glass. It is not `isInteractive`, because that glass stretches and springs back under your finger. */
export function GlassButton({ label, onPress, style, children }: { label: string; onPress: () => void; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const inside = <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.press, pressed && { opacity: 0.5 }]}>{children}</Pressable>
  if (isLiquidGlassAvailable()) return <GlassView colorScheme="dark" style={style}>{inside}</GlassView>
  return <View style={[{ backgroundColor: SPACE.plain, borderWidth: 1, borderColor: SPACE.edge }, style]}>{inside}</View>
}

/** Always the same stars, in a box of 100 by 100. */
const scatter = (from: number, many: number) => Array.from({ length: many }, (_, i) => {
  const n = from + i, part = (k: number) => { const v = Math.sin(n * k) * 43758.5453; return v - Math.floor(v) }
  return { x: part(12.9898) * 100, y: part(78.233) * 100, r: 0.35 + part(37.719) ** 3 * 0.9, o: 0.2 + part(93.989) * 0.55 }
})
const STARS = [scatter(1, 60), scatter(101, 10), scatter(201, 10)]
function Stars({ of }: { of: (typeof STARS)[number] }) {
  return <Svg width="100%" height="100%">{of.map((q, i) => <Circle key={i} cx={`${q.x}%`} cy={`${q.y}%`} r={q.r} fill="#ffffff" opacity={q.o} />)}</Svg>
}

/** Space. It stands still, whatever moves in front of it, so there is always something steady to look at. */
export function Sky({ still, top, bottom, hour }: { still: boolean; top: number; bottom: number; /** Shows another time of day than now. */ hour?: number }) {
  const dark = useDark(), [now, setNow] = useState(() => hourNow()), { from, to, t } = lightsAt(hour ?? now), mid = blend(from.mid, to.mid, t), side = blend(from.side, to.side, t)
  useEffect(() => {
    if (hour !== undefined) return
    const timer = setInterval(() => setNow(hourNow()), 600000)
    return () => clearInterval(timer)
  }, [hour])
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.sky]}>
      <View style={StyleSheet.absoluteFill}>
        <View style={StyleSheet.absoluteFill}><Stars of={STARS[0]} /></View>
        {[1, 2].map((n) => (
          <Moving key={n} style={StyleSheet.absoluteFill} loop={!still && loop({ '0%': { transform: [{ scale: 1 }], opacity: 1 }, '50%': { transform: [{ scale: 1 }], opacity: 0.4 }, '100%': { transform: [{ scale: 1 }], opacity: 1 } }, 4200 + n * 1700, 'ease-in-out', -n * 1500)}><Stars of={STARS[n]} /></Moving>
        ))}
      </View>
      {/* The horizon of a dark world. Your light lands on it, right below you. It gives the glass at the bottom something to bend. */}
      <View style={[s.world, worldIn(side), { bottom: bottom + 92 - GLOBE }]}>
        <Svg width={RIM.w} height={RIM.h} style={s.rim}>
          <Defs>
            <LinearGradient id="rim" gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={RIM.w} y2={0}>
              <Stop offset="0.04" stopColor={side} stopOpacity={0} /><Stop offset="0.3" stopColor={side} stopOpacity={0.85} /><Stop offset="0.5" stopColor={mid} stopOpacity={1} /><Stop offset="0.7" stopColor={side} stopOpacity={0.85} /><Stop offset="0.96" stopColor={side} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Path d={RIM.line} stroke="url(#rim)" strokeWidth={7} strokeOpacity={0.28} fill="none" />
          <Path d={RIM.line} stroke="url(#rim)" strokeWidth={2} fill="none" />
        </Svg>
      </View>
      {/* In light mode the clock at the top is dark, so there is a little daylight right behind it, and nowhere else. */}
      {!dark && <View style={[s.dawn, { height: Math.min(top, 64), backgroundImage: 'linear-gradient(to bottom, #d2d3d9 0%, #d2d3d9 62%, #d2d3d900 100%)' } as ViewStyle]} />}
    </View>
  )
}

const GLOBE = 1500
const worldIn = (side: string) => ({
  backgroundImage: `linear-gradient(to bottom, ${blend(SPACE.sky, side, 0.24)} 0%, ${blend(SPACE.sky, side, 0.08)} 3%, ${SPACE.sky} 7%, ${SPACE.sky} 100%)`,
  // The air above it: close to the edge, so the sky stays clear.
  boxShadow: `0 -1px 16px 0 ${side}70`,
}) as ViewStyle
/** The top of its edge, where the light is. `up` leaves room above it for the line. */
const RIM = (() => {
  const w = 600, up = 10, r = GLOBE / 2, low = (up + r - Math.sqrt(r * r - (w / 2) ** 2)).toFixed(2)
  return { w, up, h: 90, line: `M0 ${low}A${r} ${r} 0 0 1 ${w} ${low}` }
})()

const s = StyleSheet.create({
  sky: { backgroundColor: SPACE.sky, overflow: 'hidden' },
  world: { position: 'absolute', left: '50%', marginLeft: -GLOBE / 2, width: GLOBE, height: GLOBE, borderRadius: GLOBE / 2 },
  rim: { position: 'absolute', left: (GLOBE - RIM.w) / 2, top: -RIM.up },
  press: { flexGrow: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  dawn: { position: 'absolute', left: 0, right: 0, top: 0 },
})
