import { useMemo, useState } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import { SvgXml } from 'react-native-svg'
import { loop, sway, type Moves } from '../../kit/moves'
import { Moving } from '../../kit/Moving'
import { useDark, type Colors } from '../../kit/theme'
import { useMoving } from './motion'
import { AT, paint } from './pipeArt'
import { useScale } from './useScale'
import { FISH, fish, FLOOR, floor, WEED, weed } from './seaArt'

/** Bucketwise's colors: clear water and clean cards. The rough ink stays in the drawings. */
export function useSea(): Partial<Colors> {
  return useDark()
    ? { page: '#0f1b1f', card: 'rgba(255,255,255,0.09)', ink: '#f2f6f5', soft: '#b4c4c4', faint: '#8a9b9c', line: 'rgba(255,255,255,0.12)', fill: 'rgba(255,255,255,0.08)', pale: 'rgba(255,255,255,0.16)', meter: '#7cc3cc', tint: '#93d3da', washA: '#1f444b', washB: '#2b3f38', low: 'rgba(20,150,165,0.16)', mid: 'rgba(20,150,165,0.36)', high: 'rgba(20,150,165,0.58)' }
    : { page: '#eef4f2', card: 'rgba(255,255,255,0.84)', ink: '#1b2625', soft: '#475756', faint: '#7b8a89', line: 'rgba(27,38,37,0.1)', fill: 'rgba(27,38,37,0.05)', pale: 'rgba(27,38,37,0.1)', meter: '#3b8590', tint: '#0c4f5a', washA: '#a8cdca', washB: '#dbe6d3', low: '#e2efee', mid: '#bfdcdb', high: '#8fbfc1' }
}

/** Bubbles rise in two sheets, each repeating itself, so the whole sea needs two movements and not one for every bubble. */
const BUBBLES = [{ every: 620, ms: 14_000, sizes: [5, 10, 7.5, 11] }, { every: 470, ms: 17_000, sizes: [7.5, 5, 10] }]

/** The water behind the page, from just under the surface to the bottom. */
export function Deep() {
  const p = paint(useDark())
  const { width } = useWindowDimensions()
  const k = useScale(width)
  const [tall, setTall] = useState(0)
  const { moving, onLayout } = useMoving()
  return (
    <View pointerEvents="none" style={[styles.deep, { top: AT.end * k - 1, backgroundColor: p.pool, backgroundImage: `linear-gradient(to bottom, ${p.pool}, ${p.deep})` }]} onLayout={(e) => {
      onLayout(e)
      setTall(e.nativeEvent.layout.height)
    }}>
      {[{ x: 0.08, w: 46, r: 16 }, { x: 0.36, w: 78, r: 13 }, { x: 0.74, w: 54, r: 10 }].map((q, i) => (
        <Moving key={i} style={[styles.ray, { left: width * q.x, width: q.w, backgroundImage: `linear-gradient(to bottom, ${p.shine}00 8%, ${p.shine}40 34%, ${p.shine}00)`, transform: [{ rotate: `${q.r}deg` }] }]} loop={moving && sway([{ rotate: `${q.r}deg` }], [{ rotate: `${q.r + 4}deg` }], 7000 + i * 1500)} />
      ))}
      {BUBBLES.map(({ every, ms, sizes }, n) => (
        <Moving key={n} style={[styles.bubbles, { height: tall + every }]} loop={moving && loop({ '0%': { transform: [{ translateY: 0 }] }, '100%': { transform: [{ translateY: -every }] } }, ms)}>
          {Array.from({ length: Math.min(9, Math.ceil(tall / every) + 1) * sizes.length }, (_, i) => {
            const size = sizes[i % sizes.length], turn = (i % sizes.length) + n, gap = 1 + ((turn * 7) % 4)
            // Along the edges, beside the cards. A bubble must never pass over a number.
            const left = turn % 2 ? gap : width - size - gap
            return <View key={i} style={[styles.bubble, { left, top: 60 + (i * every) / sizes.length + ((turn * 37) % 60), width: size, height: size, borderRadius: size }]} />
          })}
        </Moving>
      ))}
    </View>
  )
}

/** Two fish crossing above the sand. */
export function Swim() {
  const p = paint(useDark())
  const { width } = useWindowDimensions()
  const { moving, onLayout } = useMoving()
  const [one, two] = useMemo(() => [fish(p, '#b8683f', '#cdaa5a'), fish(p, '#7f8a6a', '#8b7690')], [p])
  return (
    <View pointerEvents="none" accessibilityElementsHidden onLayout={onLayout} style={styles.swim}>
      {[{ xml: one, s: 1, y: 8, rest: 0.6 }, { xml: two, s: 0.62, y: 0, rest: 0.42 }].map((f, i) => {
        const at = (x: number) => ({ transform: [{ translateX: x }] as Moves })
        const from = -FISH.w - 10, to = width + 10
        return (
          <Moving key={i} style={[{ position: 'absolute', left: 0, top: f.y, width: FISH.w * f.s, height: FISH.h * f.s }, at(width * f.rest)]} loop={moving && loop({ '0%': at(from), '100%': at(to) }, 15000, 'linear', -15000 * f.rest)}>
            <Moving style={styles.fill} loop={moving && sway([{ translateY: 0 }, { rotate: '-4deg' }], [{ translateY: 5 }, { rotate: '4deg' }], 1500 + i * 300)}>
              <SvgXml xml={f.xml} width="100%" height="100%" />
            </Moving>
          </Moving>
        )
      })}
    </View>
  )
}

/** Sand, weeds and a treasure chest at the very end of the page. */
export function Floor() {
  const p = paint(useDark())
  const { width } = useWindowDimensions()
  const { moving, onLayout } = useMoving()
  const ground = useMemo(() => floor(p, width), [p, width]), plant = useMemo(() => weed(p, p.leaf), [p])
  return (
    <View pointerEvents="none" accessibilityElementsHidden onLayout={onLayout} style={styles.floor}>
      {[{ x: 14, s: 1, b: 58 }, { x: 52, s: 0.7, b: 62 }, { x: width * 0.56, s: 0.85, b: 62 }].map((q, i) => (
        <Moving key={i} style={{ position: 'absolute', left: q.x, bottom: q.b, width: WEED.w * q.s, height: WEED.h * q.s, transformOrigin: 'bottom' }} loop={moving && sway([{ skewX: '-5deg' }], [{ skewX: '6deg' }], 3200 + i * 500, -i * 900)}>
          <SvgXml xml={plant} width="100%" height="100%" />
        </Moving>
      ))}
      {/* More sand, for when you pull the page up past its end. */}
      <View style={[styles.under, { backgroundColor: p.hillMid }]} />
      <View style={styles.sand}>
        <SvgXml xml={ground} width="100%" height="100%" />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  deep: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  bubbles: { position: 'absolute', left: 0, right: 0, top: 0 },
  bubble: { position: 'absolute', borderWidth: 1, borderColor: 'rgba(255,255,255,0.55)', backgroundColor: 'rgba(255,255,255,0.2)' },
  ray: { position: 'absolute', top: -60, height: 620, transformOrigin: 'top' },
  swim: { height: 48, marginHorizontal: -16, marginVertical: -10, overflow: 'hidden' },
  // Cancels the page's margins, so the sand runs edge to edge and on behind the glass tabs.
  floor: { height: FLOOR + 24, marginHorizontal: -16, marginBottom: -48 },
  under: { position: 'absolute', left: 0, right: 0, top: FLOOR + 22, height: 700 },
  sand: { position: 'absolute', left: 0, right: 0, bottom: 0, height: FLOOR },
})
