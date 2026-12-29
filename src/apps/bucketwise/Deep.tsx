import { useIsFocused } from 'expo-router'
import { useMemo, useState } from 'react'
import { StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native'
import Animated, { useReducedMotion } from 'react-native-reanimated'
import { SvgXml } from 'react-native-svg'
import { useDark, type Colors } from '../../kit/theme'
import { loop, sway } from './motion'
import { AT, paint } from './pipeArt'
import { useScale } from './useScale'
import { FISH, fish, FLOOR, floor, WEED, weed } from './seaArt'

const useMoving = () => {
  const still = useReducedMotion()
  return useIsFocused() && !still
}

/** Bucketwise's colors: clear water and clean cards. The rough ink stays in the drawings. */
export function useSea(): Partial<Colors> {
  return useDark()
    ? { page: '#0f1b1f', card: 'rgba(255,255,255,0.09)', ink: '#f2f6f5', soft: '#b4c4c4', faint: '#8a9b9c', line: 'rgba(255,255,255,0.12)', fill: 'rgba(255,255,255,0.08)', pale: 'rgba(255,255,255,0.16)', meter: '#7cc3cc', tint: '#93d3da', washA: '#1f444b', washB: '#2b3f38', low: '#1f3a40', mid: '#2a5259', high: '#3a717a' }
    : { page: '#eef4f2', card: 'rgba(255,255,255,0.84)', ink: '#1b2625', soft: '#475756', faint: '#7b8a89', line: 'rgba(27,38,37,0.1)', fill: 'rgba(27,38,37,0.05)', pale: 'rgba(27,38,37,0.1)', meter: '#3b8590', tint: '#0c4f5a', washA: '#a8cdca', washB: '#dbe6d3', low: '#e2efee', mid: '#bfdcdb', high: '#8fbfc1' }
}

/** The water behind the page, from just under the surface to the bottom. */
export function Deep() {
  const p = paint(useDark())
  const { width } = useWindowDimensions()
  const k = useScale(width)
  const [tall, setTall] = useState(0)
  const moving = useMoving()
  const RISE = 210
  return (
    <View pointerEvents="none" style={[styles.deep, { top: AT.end * k - 1, backgroundColor: p.pool, backgroundImage: `linear-gradient(to bottom, ${p.pool}, ${p.deep})` }]} onLayout={(e) => setTall(e.nativeEvent.layout.height)}>
      {[{ x: 0.08, w: 46, r: 16 }, { x: 0.36, w: 78, r: 13 }, { x: 0.74, w: 54, r: 10 }].map((q, i) => (
        <Animated.View key={i} style={[styles.ray, { left: width * q.x, width: q.w, backgroundImage: `linear-gradient(to bottom, ${p.shine}00 8%, ${p.shine}40 34%, ${p.shine}00)`, transform: [{ rotate: `${q.r}deg` }] }, moving && sway([{ rotate: `${q.r}deg` }], [{ rotate: `${q.r + 4}deg` }], 7000 + i * 1500)]} />
      ))}
      {Array.from({ length: Math.min(28, Math.floor(tall / 95)) }, (_, i) => {
        const size = 5 + ((i * 5) % 4) * 2.5
        // Mostly along the edges, where the cards leave room to see them.
        const x = i % 3 === 0 ? 3 + ((i * 7) % 6) : i % 3 === 1 ? width - 14 + ((i * 5) % 6) : (i * 83) % width
        const up = (y: number) => [{ translateY: -y }, { translateX: Math.sin(y / 30 + i) * 3 }] as NonNullable<ViewStyle['transform']>
        return (
          <Animated.View
            key={i}
            style={[
              { position: 'absolute', left: x, top: 120 + i * 95, width: size, height: size, borderRadius: size, borderWidth: 1, borderColor: 'rgba(255,255,255,0.55)', backgroundColor: 'rgba(255,255,255,0.2)' },
              moving && loop({ '0%': { opacity: 0, transform: up(0) }, '15%': { opacity: 0.9, transform: up(RISE * 0.15) }, '80%': { opacity: 0.9, transform: up(RISE * 0.8) }, '100%': { opacity: 0, transform: up(RISE) } }, 4600 + (i % 4) * 900, 'linear', -i * 1700),
            ]}
          />
        )
      })}
    </View>
  )
}

/** Two fish crossing above the sand. */
export function Swim() {
  const p = paint(useDark())
  const { width } = useWindowDimensions()
  const moving = useMoving()
  const [one, two] = useMemo(() => [fish(p, '#b8683f', '#cdaa5a'), fish(p, '#7f8a6a', '#8b7690')], [p])
  return (
    <View pointerEvents="none" accessibilityElementsHidden style={styles.swim}>
      {[{ xml: one, s: 1, y: 8, rest: 0.6 }, { xml: two, s: 0.62, y: 0, rest: 0.42 }].map((f, i) => {
        const at = (x: number) => ({ transform: [{ translateX: x }] as NonNullable<ViewStyle['transform']> })
        const from = -FISH.w - 10, to = width + 10
        return (
          <Animated.View key={i} style={[{ position: 'absolute', left: 0, top: f.y, width: FISH.w * f.s, height: FISH.h * f.s }, moving ? loop({ '0%': at(from), '100%': at(to) }, 15000, 'linear', -15000 * f.rest) : at(width * f.rest)]}>
            <Animated.View style={[styles.fill, moving && sway([{ translateY: 0 }, { rotate: '-4deg' }], [{ translateY: 5 }, { rotate: '4deg' }], 1500 + i * 300)]}>
              <SvgXml xml={f.xml} width="100%" height="100%" />
            </Animated.View>
          </Animated.View>
        )
      })}
    </View>
  )
}

/** Sand, weeds and a treasure chest at the very end of the page. */
export function Floor() {
  const p = paint(useDark())
  const { width } = useWindowDimensions()
  const moving = useMoving()
  const ground = useMemo(() => floor(p, width), [p, width]), plant = useMemo(() => weed(p, p.leaf), [p])
  return (
    <View pointerEvents="none" accessibilityElementsHidden style={styles.floor}>
      {[{ x: 14, s: 1, b: 58 }, { x: 52, s: 0.7, b: 62 }, { x: width * 0.56, s: 0.85, b: 62 }].map((q, i) => (
        <Animated.View key={i} style={[{ position: 'absolute', left: q.x, bottom: q.b, width: WEED.w * q.s, height: WEED.h * q.s, transformOrigin: 'bottom' }, moving && sway([{ skewX: '-5deg' }], [{ skewX: '6deg' }], 3200 + i * 500, -i * 900)]}>
          <SvgXml xml={plant} width="100%" height="100%" />
        </Animated.View>
      ))}
      <View style={styles.sand}>
        <SvgXml xml={ground} width="100%" height="100%" />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  deep: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  ray: { position: 'absolute', top: -60, height: 620, transformOrigin: 'top' },
  swim: { height: 48, marginHorizontal: -16, marginVertical: -10, overflow: 'hidden' },
  // Cancels the page's margins, so the sand runs edge to edge and on behind the glass tabs.
  floor: { height: FLOOR + 24, marginHorizontal: -16, marginBottom: -48 },
  sand: { position: 'absolute', left: 0, right: 0, bottom: 0, height: FLOOR },
})
