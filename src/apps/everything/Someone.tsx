import { memo, useId } from 'react'
import { StyleSheet, View, type ViewStyle } from 'react-native'
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Stop } from 'react-native-svg'
import { loop } from '../../kit/moves'
import { Moving } from '../../kit/Moving'
import { Face } from './Face'

// A friend: their photo, or a small soft alien until there is one. It looks at you, and its face shows how close you are:
// happy close by, calm further out, and asleep far away.

const COLORS = ['#a78fe3', '#e39b82', '#82ba9f', '#dab872', '#809fdb', '#d88fac', '#74b6c0']
export const colorOf = (n: number) => COLORS[n % COLORS.length]

/** From one color to another. */
export function blend(from: string, to: string, t: number) {
  const a = parseInt(from.slice(1), 16), b = parseInt(to.slice(1), 16), part = (by: number) => Math.round(((a >> by) & 255) + (((b >> by) & 255) - ((a >> by) & 255)) * t)
  return `#${((1 << 24) + (part(16) << 16) + (part(8) << 8) + part(0)).toString(16).slice(1)}`
}

interface Body { shape: string; /** How high its eyes are. */ look: number; eyes: 1 | 2 | 3; /** What grows on its head. */ horns: [line: string, x: number, y: number][] }
// All in a box of 100 by 100.
export const BODIES: Body[] = [
  { shape: 'M50 18C72 18 88 35 88 58C88 80 72 92 50 92C28 92 12 80 12 58C12 35 28 18 50 18Z', look: 54, eyes: 2, horns: [['M37 24C35 16 32 12 28 9', 27, 8], ['M63 24C65 16 68 12 72 9', 73, 8]] },
  { shape: 'M50 16C68 16 78 31 80 50C82 72 76 92 50 92C24 92 18 72 20 50C22 31 32 16 50 16Z', look: 45, eyes: 1, horns: [['M50 20C50 13 53 9 57 7', 58, 6]] },
  { shape: 'M50 13C72 13 86 31 86 55V80C86 90 76 94 70 87C65 81 59 82 56 88C53 93 47 93 44 88C41 82 35 81 30 87C24 94 14 90 14 80V55C14 31 28 13 50 13Z', look: 47, eyes: 2, horns: [] },
  { shape: 'M50 31C74 29 94 44 93 65C92 82 76 90 50 90C24 90 8 82 7 65C6 44 26 33 50 31Z', look: 58, eyes: 3, horns: [['M30 38C28 28 25 23 21 20', 20, 18], ['M70 38C72 28 75 23 79 20', 80, 18]] },
  { shape: 'M34 24C42 12 60 12 67 23C82 22 93 36 88 51C96 65 88 82 73 83C65 94 42 95 33 85C17 86 6 71 13 56C5 41 17 24 34 24Z', look: 51, eyes: 2, horns: [] },
  { shape: 'M52 9C60 10 59 25 68 35C80 47 90 57 88 71C85 86 70 92 50 92C30 92 15 86 12 71C10 57 20 47 32 35C41 25 42 8 52 9Z', look: 61, eyes: 2, horns: [] },
]
export const DARK = '#17141f'
const BAND = 34

interface AlienProps { id: number; color: string; size: number; /** From 0 to 1. */ close: number; /** Where it is, seen from you. The light and its eyes follow that. */ angle: number; still?: boolean }
function Alien({ id, color, size, close, angle, still }: AlienProps) {
  const name = `a${useId().replace(/\W/g, '')}`, { shape, look, eyes, horns } = BODIES[id % BODIES.length], unit = size / 100
  const x = -Math.cos(angle), y = -Math.sin(angle), skin = blend(color, '#15141f', (1 - close) * 0.38), asleep = close < 0.2, happy = close > 0.55
  const at = eyes === 1 ? [50] : eyes === 2 ? [37, 63] : [30, 50, 70], mouth = look + (eyes === 1 ? 20 : 15)
  const eye = (cx: number) => {
    const ex = cx + x * 2.4, ey = BAND / 2 + y * 2
    if (asleep) return <Path key={cx} d={`M${cx - 6} ${BAND / 2}Q${cx} ${BAND / 2 + 5.5} ${cx + 6} ${BAND / 2}`} stroke={DARK} strokeWidth={2.6} strokeLinecap="round" fill="none" />
    if (eyes === 1) return <G key={cx}><Circle cx={cx} cy={BAND / 2} r={13.5} fill="#f6f1ec" /><Circle cx={cx + x * 4.2} cy={BAND / 2 + y * 4.2} r={7.6} fill={DARK} /><Circle cx={cx + x * 4.2 - 2.4} cy={BAND / 2 + y * 4.2 - 2.6} r={2.3} fill="#ffffff" /></G>
    const big = eyes === 2 ? 1 : 0.78
    return <G key={cx}><Ellipse cx={ex} cy={ey} rx={5.8 * big} ry={7.6 * big} fill={DARK} /><Circle cx={ex - 1.7 * big} cy={ey - 2.8 * big} r={2.1 * big} fill="#ffffff" /></G>
  }
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id={name} gradientUnits="userSpaceOnUse" cx={50 + x * 22} cy={55 + y * 22} fx={50 + x * 26} fy={55 + y * 26} r={66}>
            <Stop offset="0" stopColor={blend(skin, '#fff4e6', 0.34)} /><Stop offset="0.42" stopColor={skin} /><Stop offset="1" stopColor={blend(skin, '#0e0c1a', 0.66)} />
          </RadialGradient>
        </Defs>
        {horns.map(([line, hx, hy]) => <G key={hx}><Path d={line} stroke={blend(skin, '#0e0c1a', 0.2)} strokeWidth={3.4} strokeLinecap="round" fill="none" /><Circle cx={hx} cy={hy} r={4.6} fill={blend(skin, '#fff4e6', 0.3)} /></G>)}
        <Path d={shape} fill={`url(#${name})`} />
        {happy && eyes !== 1 && [at[0] - 9, at[at.length - 1] + 9].map((cx) => <Ellipse key={cx} cx={cx} cy={look + 11} rx={5} ry={3.2} fill="#ff9d94" opacity={0.5} />)}
        {asleep
          ? <Ellipse cx={50} cy={mouth - 1} rx={2.4} ry={2} fill={DARK} opacity={0.8} />
          : <Path d={happy ? `M43 ${mouth - 2}Q50 ${mouth + 8} 57 ${mouth - 2}Z` : `M45 ${mouth}Q50 ${mouth + 4} 55 ${mouth}`} stroke={DARK} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill={happy ? DARK : 'none'} />}
      </Svg>
      {/* The eyes are apart, so they can blink. */}
      <Moving style={{ position: 'absolute', left: 0, top: (look - BAND / 2) * unit, width: size, height: BAND * unit }} loop={!still && !asleep && loop({ '0%': { transform: [{ scaleY: 1 }] }, '95%': { transform: [{ scaleY: 1 }] }, '97%': { transform: [{ scaleY: 0.08 }] }, '100%': { transform: [{ scaleY: 1 }] } }, 5200 + (id % 5) * 900, 'linear', -id * 1700)}>
        <Svg width={size} height={BAND * unit} viewBox={`0 0 100 ${BAND}`}>{at.map(eye)}</Svg>
      </Moving>
    </View>
  )
}

/** Someone, as big as `size`. Only drawn again when something about them changed, because there can be many. */
export const Someone = memo(function Someone({ id, color, face, size, close, angle = 0.5, still }: { id: number; /** Their number in the list of colors. */ color: number; face?: string; size: number; close: number; angle?: number; still?: boolean }) {
  const own = colorOf(color), big = size * 1.12
  if (!face) return <View style={{ width: size, height: size }}><View style={{ position: 'absolute', left: (size - big) / 2, top: (size - big) / 2 }}><Alien id={id} color={own} size={big} close={close} angle={angle} still={still} /></View></View>
  // A photo is a round window with a thin edge in their color, a little darker on the side away from you.
  const edge = Math.max(size < 50 ? 1.25 : 2, size * 0.03), inside = size - edge * 4, round = { width: inside, height: inside, borderRadius: inside / 2 }
  return (
    <View style={[s.middle, { width: size, height: size, borderRadius: size / 2, borderWidth: edge, borderColor: blend(own, '#15141f', (1 - close) * 0.38) }]}>
      <Face uri={face} size={inside} />
      <View style={[round, s.over, { backgroundImage: 'linear-gradient(to right, rgba(10,8,20,0) 45%, rgba(10,8,20,0.42) 100%)', transform: [{ rotate: `${angle}rad` }] } as ViewStyle]} />
    </View>
  )
})

const s = StyleSheet.create({
  middle: { alignItems: 'center', justifyContent: 'center' },
  over: { position: 'absolute' },
})
