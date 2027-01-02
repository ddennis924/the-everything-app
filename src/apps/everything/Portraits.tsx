import { Circle, drawAsImage, FilterMode, Group, Image, ImageFormat, LinearGradient, MipmapMode, Oval, Path, RadialGradient, useImage } from '@shopify/react-native-skia'
import { useEffect, type ReactElement } from 'react'
import { useStore } from '../../kit/store'
import type { Friend } from './core'
import { YOU } from './faces'
import { blend, BODIES, colorOf, DARK } from './Someone'
import { alienStamp, faceStamp, isOld, MOODS, stamps, type Mood } from './stamps'
import { store } from './store'
import { HORIZON } from './widgets'

// Makes the small pictures the Home Screen needs: everyone's face, or their alien in each mood. Shows nothing itself.

// Small, because the phone goes through all of them each time it draws the widgets.
const SIDE = 112

async function picture(what: ReactElement, format: ImageFormat.PNG | ImageFormat.JPEG, size = { width: SIDE, height: SIDE }) {
  const image = await drawAsImage(what, size)
  return image ? `data:image/${format === ImageFormat.PNG ? 'png' : 'jpeg'};base64,${image.encodeToBase64(format, 86)}` : null
}
/** Keeps them, and draws the widget again: that follows the app's own data. */
function keep(made: Record<string, string>) {
  stamps.set((s) => ({ ...Object.fromEntries(Object.entries(s).filter(([name]) => !isOld(name))), ...made }))
  store.set((d) => ({ ...d }))
}

/** The same alien as in the app, standing still. */
function alien(id: number, color: number, mood: Mood) {
  const { shape, look, eyes, horns } = BODIES[id % BODIES.length], skin = blend(colorOf(color), '#15141f', { asleep: 0.3, calm: 0.2, happy: 0.06 }[mood])
  const at = eyes === 1 ? [50] : eyes === 2 ? [37, 63] : [30, 50, 70], mouth = look + (eyes === 1 ? 20 : 15), big = eyes === 2 ? 1 : 0.78
  const line = { style: 'stroke', strokeCap: 'round', strokeJoin: 'round', color: DARK } as const
  const eye = (x: number) => (mood === 'asleep' ? <Path key={x} path={`M${x - 6} ${look}Q${x} ${look + 5.5} ${x + 6} ${look}`} strokeWidth={2.6} {...line} />
    : eyes === 1 ? <Group key={x}><Circle cx={x} cy={look} r={13.5} color="#f6f1ec" /><Circle cx={x} cy={look + 1} r={7.6} color={DARK} /><Circle cx={x - 2.4} cy={look - 1.6} r={2.3} color="#ffffff" /></Group>
    : <Group key={x}><Oval x={x - 5.8 * big} y={look - 7.6 * big} width={11.6 * big} height={15.2 * big} color={DARK} /><Circle cx={x - 1.7 * big} cy={look - 2.8 * big} r={2.1 * big} color="#ffffff" /></Group>)
  return (
    <Group transform={[{ scale: SIDE / 100 }]}>
      {horns.map(([path, x, y]) => <Group key={x}><Path path={path} strokeWidth={3.4} {...line} color={blend(skin, '#0e0c1a', 0.2)} /><Circle cx={x} cy={y} r={4.6} color={blend(skin, '#fff4e6', 0.3)} /></Group>)}
      <Path path={shape}><RadialGradient c={{ x: 36, y: 38 }} r={66} colors={[blend(skin, '#fff4e6', 0.34), skin, blend(skin, '#0e0c1a', 0.66)]} positions={[0, 0.42, 1]} /></Path>
      {mood === 'happy' && eyes !== 1 && [at[0] - 9, at[at.length - 1] + 9].map((x) => <Oval key={x} x={x - 5} y={look + 7.8} width={10} height={6.4} color="#ff9d94" opacity={0.5} />)}
      {at.map(eye)}
      {mood === 'asleep' ? <Oval x={47.6} y={mouth - 3} width={4.8} height={4} color={DARK} />
        : mood === 'happy' ? <Path path={`M43 ${mouth - 2}Q50 ${mouth + 8} 57 ${mouth - 2}Z`} color={DARK} />
        : <Path path={`M45 ${mouth}Q50 ${mouth + 4} 55 ${mouth}`} strokeWidth={2.4} {...line} />}
    </Group>
  )
}
/** The horizon, a little wider than the widest widget. */
const WIDE = (() => {
  const k = 600 / HORIZON.w, h = Math.round(HORIZON.h * k), up = HORIZON.up * k, r = 750 * k, low = up + r - Math.sqrt(r * r - 300 * 300)
  return { size: { width: 600, height: h }, up, h, line: `M0 ${low.toFixed(2)}A${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 600 ${low.toFixed(2)}` }
})()
function horizon() {
  const light = () => <LinearGradient start={{ x: 0, y: 0 }} end={{ x: 600, y: 0 }} colors={['#a396ee30', '#a396eed9', '#fbdcc0', '#a396eed9', '#a396ee30']} positions={[0, 0.3, 0.5, 0.7, 1]} />
  return (
    <Group>
      <Path path={`${WIDE.line}L600 ${WIDE.h}L0 ${WIDE.h}Z`}><LinearGradient start={{ x: 0, y: WIDE.up }} end={{ x: 0, y: WIDE.up + 50 }} colors={['#2b2840', '#050507']} /></Path>
      <Path path={WIDE.line} style="stroke" strokeWidth={11} opacity={0.28}>{light()}</Path>
      <Path path={WIDE.line} style="stroke" strokeWidth={3}>{light()}</Path>
    </Group>
  )
}
const OTHERS: Record<string, () => ReactElement> = {
  horizon,
  star: () => <Circle cx={SIDE / 2} cy={SIDE / 2} r={SIDE / 2 - 1}><RadialGradient c={{ x: SIDE / 2, y: SIDE * 0.46 }} r={SIDE / 2} colors={['#f0d2a8', '#dfae7c', '#b97d5c']} positions={[0, 0.54, 1]} /></Circle>,
}

function Shrink({ id, face }: { id: number; face: string }) {
  const image = useImage(face)
  useEffect(() => {
    if (!image) return
    let gone = false
    picture(<Image image={image} x={0} y={0} width={SIDE} height={SIDE} fit="fill" sampling={{ filter: FilterMode.Linear, mipmap: MipmapMode.Linear }} />, ImageFormat.JPEG)
      // Without it, the Home Screen has a plain circle in their color.
      .then((made) => { if (made && !gone) keep({ [faceStamp(id)]: made }) }, () => {})
    return () => { gone = true }
  }, [image, id])
  return null
}

export function Portraits({ friends, faces }: { friends: Friend[]; faces: Record<string, string> }) {
  const have = useStore(stamps)
  const wanted = new Map<string, () => ReactElement>(Object.entries(OTHERS))
  for (const f of friends) if (!faces[f.id]) for (const mood of MOODS) wanted.set(alienStamp(f.id, f.color, mood), () => alien(f.id, f.color, mood))
  const missing = [...wanted].filter(([name]) => !have[name])
  useEffect(() => {
    if (!missing.length) return
    let gone = false
    // Not while the app is opening.
    const timer = setTimeout(async () => {
      const made: Record<string, string> = {}
      try {
        for (const [name, draw] of missing) {
          const got = await picture(draw(), ImageFormat.PNG, name === 'horizon' ? WIDE.size : undefined)
          if (gone) return
          if (got) made[name] = got
        }
      } catch { /* The Home Screen has plain circles instead. */ }
      if (!gone && Object.keys(made).length) keep(made)
    }, 1200)
    return () => { gone = true; clearTimeout(timer) }
  }, [missing.map(([name]) => name).join(' ')]) // eslint-disable-line react-hooks/exhaustive-deps
  return <>{[YOU, ...friends.map((f) => f.id)].filter((id) => faces[id] && !have[faceStamp(id)]).map((id) => <Shrink key={`${id} ${faces[id].length} ${faces[id].slice(-40)}`} id={id} face={faces[id]} />)}</>
}
