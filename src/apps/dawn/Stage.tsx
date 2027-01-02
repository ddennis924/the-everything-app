import Animated, { useAnimatedProps, useDerivedValue, type SharedValue } from 'react-native-reanimated'
import Svg, { Path, type PathProps } from 'react-native-svg'
import { useDark } from '../../kit/theme'
import type { Frame, Look, Scene } from './scenes'

const Shape = Animated.createAnimatedComponent(Path)
/** Brown ink, paper and one warm color. Only water to drink is blue. */
const light = { ink: '#4a3a2a', soft: '#8b7860', tone: '#e0d1b6', body: '#fbf5e8', warm: '#cf9350', water: '#6fa3c4' }
const dark: typeof light = { ink: '#e6d8c0', soft: '#a39378', tone: '#433a2d', body: '#25211a', warm: '#cf9250', water: '#6a9fc2' }
const lookOf = (c: typeof light): Record<Look, PathProps> => ({
  warm: { fill: c.warm },
  water: { fill: c.water },
  tone: { fill: c.tone, stroke: c.ink, strokeWidth: 2 },
  body: { fill: c.body, stroke: c.ink, strokeWidth: 2 },
  line: { fill: 'none', stroke: c.ink, strokeWidth: 2 },
  thin: { fill: 'none', stroke: c.soft, strokeWidth: 1.75 },
  dots: { fill: c.ink, stroke: c.ink, strokeWidth: 1 },
  band: { fill: 'none', stroke: c.warm, strokeWidth: 11 },
})

function Layer({ frame, at, look }: { frame: SharedValue<Frame>; at: number; look: PathProps }) {
  const props = useAnimatedProps(() => { const now = frame.get(); return { d: now.d[at] || 'M0 0', opacity: now.o?.[at] ?? 1 } })
  return <Shape {...look} strokeLinecap="round" strokeLinejoin="round" animatedProps={props} />
}

/** One game, drawn in ink. It moves with your breath and nothing else has to be tapped. */
export function Stage({ scene, size, inn, out, time, wind }: { scene: Scene; size: number; inn: SharedValue<number>; out: SharedValue<number>; time: SharedValue<number>; wind: SharedValue<number> }) {
  const looks = lookOf(useDark() ? dark : light), { draw } = scene
  const frame = useDerivedValue(() => draw(inn.get(), out.get(), time.get(), wind.get()))
  return <Svg width={size} height={size} viewBox="0 0 400 400">{scene.looks.map((x, k) => <Layer key={k} frame={frame} at={k} look={looks[x]} />)}</Svg>
}
