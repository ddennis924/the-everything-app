import { today } from '../../kit/date'
import type { Piece, Widgets } from '../../kit/widgets'
import { closeness, dayToAsk, isDue, shortNames, type Data, type Friend } from './core'
import { alienStamp, faceStamp, moodOf, stamps } from './stamps'

// Orbit on the Home Screen: you rise on the horizon, and your friends stand in arcs above you, the closest ones in the first.
// That way no room is lost below you, and many more people fit. A tap opens the question of the day.

const SKY = '#050507', WHITE = '#ffffff', DARK = '#17141f', WARM = '#e6c196'
const COLORS = ['#a78fe3', '#e39b82', '#82ba9f', '#dab872', '#809fdb', '#d88fac', '#74b6c0']
/** A few stars: across from -0.5 to 0.5, down from 0 to 1, and how bright they are. */
const STARS = [[-0.42, 0.14, 0.5], [-0.2, 0.05, 0.3], [0.13, 0.1, 0.45], [0.44, 0.23, 0.35], [-0.46, 0.56, 0.3], [0.33, 0.6, 0.25], [0.46, 0.72, 0.5], [-0.35, 0.9, 0.4], [-0.1, 0.4, 0.3], [0.24, 0.35, 0.45]]

/** A friend as their photo or their alien. Until the app has made that picture, a small round one with eyes. */
function someone(f: Friend, close: number, x: number, y: number, r: number): Piece[] {
  const own = COLORS[f.color % COLORS.length], all = stamps.get(), face = all[faceStamp(f.id)], alien = all[alienStamp(f.id, f.color, moodOf(close))], disc = (color: string, by: number): Piece => ({ shape: 'circle', color, w: by * 2, h: by * 2, at: [x, y] })
  if (face) return [disc(own, r), disc(SKY, r - 1), { picture: face, w: (r - 1.75) * 2, h: (r - 1.75) * 2, round: r - 1.75, at: [x, y] }]
  if (alien) return [{ picture: alien, w: r * 2.2, h: r * 2.2, at: [x, y - r * 0.06] }]
  return [disc(own, r), ...[-0.3, 0.3].map((side): Piece => ({ shape: 'box', color: DARK, round: r * 0.12, w: r * 0.24, h: r * 0.34, at: [x + side * r, y] }))]
}

/** What everyone has to fit in: `sun` is your middle and `ground` the horizon, both from the top. */
interface Room { w: number; sun: number; ground: number; me: number; names: boolean }
/** How high a name is, and from which size on there is one. */
const NAME = 12, NAMED = 46
interface Arc { far: number; /** From where to where there is room, as angles. */ free: [from: number, to: number][]; step: number }

/** The arcs around you for friends who each take up `each`. */
function arcsOf({ w, sun, ground, me, names }: Room, each: number): { arcs: Arc[]; r: number; label: number } {
  const label = names && each >= NAMED ? NAME : 0, r = (each - 4 - label) / 2, side = w / 2 - Math.max(r, label && 19) - 5, arcs: Arc[] = []
  for (let far = me + 4 + r + label; far < w + ground; far += each) {
    const free: [number, number][] = []
    let from: number | null = null
    for (let i = 0; i <= 240; i++) {
      const a = -0.4 + (i / 240) * (Math.PI + 0.8), x = Math.cos(a) * far, y = sun - Math.sin(a) * far, fits = i < 240 && Math.abs(x) <= side && y - r >= 5 && y + r + label <= ground - 1
      if (fits && from === null) from = a
      if (!fits && from !== null) { free.push([from, a - (Math.PI + 0.8) / 240]); from = null }
    }
    if (free.length) arcs.push({ far, free, step: 2 * Math.asin(Math.min(1, each / (2 * far))) })
  }
  return { arcs, r, label }
}
const roomFor = ([from, to]: [number, number], step: number) => Math.floor((to - from) / step + 1e-6) + 1

const known = new Map<string, ReturnType<typeof find>>()
/** The places for so many people only change with their number, and a week of drawings asks for them again and again. */
function places(n: number, room: Room) {
  const key = [n, room.w, room.ground, room.me, room.names].join(' '), had = known.get(key) ?? find(n, room)
  known.set(key, had)
  return had
}
/** A place for everyone, closest first, as big as it can be for so many. */
function find(n: number, room: Room) {
  let each = Math.min(76, Math.min(room.w, room.ground) * 0.46), now = arcsOf(room, each)
  while (each > 20 && now.arcs.reduce((sum, a) => sum + a.free.reduce((s, f) => s + roomFor(f, a.step), 0), 0) < n) now = arcsOf(room, --each)
  const out: { x: number; y: number; arc: number }[] = [], used: number[] = []
  for (const [arc, { far, free, step }] of now.arcs.entries()) {
    const most = free.map((f) => roomFor(f, step)), has = free.map(() => 0)
    for (let left = n - out.length; left > 0; left--) {
      const at = most.reduce((best, m, i) => (m - has[i] > most[best] - has[best] ? i : best), 0)
      if (has[at] >= most[at]) break
      has[at]++
    }
    if (!has.some(Boolean)) break
    used.push(far)
    // Together in the middle when there are only a few, and from edge to edge when it is full.
    free.forEach(([from, to], i) => {
      const gap = has[i] > 1 ? Math.min((to - from) / (has[i] - 1), step * 1.5) : 0
      for (let k = 0; k < has[i]; k++) { const a = (from + to) / 2 + (k - (has[i] - 1) / 2) * gap; out.push({ x: Math.cos(a) * far, y: room.sun - Math.sin(a) * far, arc }) }
    })
  }
  return { ...now, out, used }
}

/** The whole widget. `ask` is written on the ground. */
function map(friends: { f: Friend; close: number }[], labels: Map<number, string>, w: number, h: number, size: 'small' | 'medium' | 'large', ask: string | null): Piece {
  const me = { small: 15, medium: 17, large: 24 }[size], ground = h - (ask ? (size === 'large' ? 34 : 27) : size === 'large' ? 16 : 11), sun = ground - me * 0.85, n = friends.length
  const { out, used, r, label } = places(n, { w, sun, ground, me, names: size !== 'small' }), bodies: Piece[] = [], all = stamps.get(), down = (y: number) => y - h / 2
  let done = 0
  used.forEach((_, arc) => {
    // In an arc, everyone stands on the same side of you as in the app.
    const spots = out.filter((p) => p.arc === arc).sort((a, b) => a.x - b.x), here = friends.slice(done, done + spots.length).sort((a, b) => Math.cos(a.f.angle) - Math.cos(b.f.angle))
    here.forEach(({ f, close }, i) => {
      const { x, y } = spots[i], by = r * (0.9 - 0.06 * (arc / Math.max(1, used.length - 1)))
      bodies.push(...someone(f, close, x, down(y), by))
      if (label) bodies.push({ text: labels.get(f.id) ?? f.name, size: 10, weight: 'medium', color: '#ffffffd9', w: r * 2 + label + 2, at: [x, down(y + by + 6.5)] })
    })
    done += spots.length
  })
  const mine = all[faceStamp(0)], star = all.star, at = [0, down(sun)] as const
  return { w, h, layers: [
    ...STARS.map(([x, y, see]): Piece => ({ shape: 'circle', color: WHITE, see, w: 1.2, h: 1.2, at: [x * w, down(y * ground)] })),
    // A circle can't be wider than 500.
    ...used.filter((far) => far < 250).map((far): Piece => ({ shape: 'circle', color: '#c3b9ea30', line: 0.75, w: far * 2, h: far * 2, at })),
    // The app draws the horizon. Until then the ground is dark, with a thin line on it.
    ...(all.horizon ? [{ picture: all.horizon, w: HORIZON.w, h: HORIZON.h, at: [0, down(ground - HORIZON.up + HORIZON.h / 2)] } satisfies Piece]
      : [{ shape: 'box', color: SKY, w: w + 40, h: 60, at: [0, down(ground + 30)] } satisfies Piece, { shape: 'box', color: '#a396ee90', w: w + 40, h: 1, at: [0, down(ground)] } satisfies Piece]),
    ...bodies,
    star ? { picture: star, w: me * 2, h: me * 2, at } : { shape: 'circle', color: WARM, w: me * 2, h: me * 2, at },
    ...(mine ? [{ picture: mine, w: me * 2 - 3, h: me * 2 - 3, round: me - 1.5, at } satisfies Piece] : []),
    ...(ask ? [{ text: ask, size: size === 'large' ? 14 : 12, weight: 'semibold', color: WARM, at: [0, down((sun + me + h) / 2 - 1)] } satisfies Piece] : []),
  ] }
}
/** How big the picture of the horizon is, and how much of it is above the line. */
export const HORIZON = { w: 380, h: 60, up: 8 }

const MOST = { small: 12, medium: 18, large: 30 }
export const widgets: Widgets<Data> = {
  closest: {
    name: 'Closest friends',
    // From five in the afternoon the question is about today.
    hours: [17],
    draw: (d, at, { size, w, h }) => {
      if (size === 'circle' || size === 'wide') return null
      // It doesn't say which day it is about, so that most days look the same and iOS gets fewer drawings. The app says it.
      const day = today(at), asks = isDue(d, dayToAsk(day, at.getHours()))
      const near = d.friends.map((f) => ({ f, close: closeness(f, day) })).sort((a, b) => b.close - a.close).slice(0, MOST[size]), more = near.length - 4
      const base = { says: `Closest to you: ${near.slice(0, 4).map(({ f }) => f.name).join(', ') || 'nobody yet'}${more > 0 ? ` and ${more} more` : ''}.${asks ? ' Who did you talk to?' : ''}`, tap: 'question', back: SKY }
      if (!near.length) return { ...base, show: { text: 'Add your first friend', size: 17, color: WHITE, lines: 2, pad: 16 } }
      return { ...base, show: map(near, shortNames(d.friends), w, h, size, asks ? 'Who did you talk to?' : null) }
    },
  },
}
