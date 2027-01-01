import { today } from '../../kit/date'
import type { Piece, Widgets } from '../../kit/widgets'
import { closeness, dayToAsk, isDue, type Data, type Friend } from './core'
import { alienStamp, faceStamp, moodOf, stamps } from './stamps'

// Orbit on the Home Screen: you in the middle, and the friends closest to you now. A tap opens the question of the day.

const SKY = '#050507', WHITE = '#ffffff', DARK = '#17141f', WARM = '#e6c196'
const COLORS = ['#a78fe3', '#e39b82', '#82ba9f', '#dab872', '#809fdb', '#d88fac', '#74b6c0']
/** A few stars, from -0.5 to 0.5 of the widget, and how bright they are. */
const STARS = [[-0.42, -0.36, 0.5], [-0.2, -0.45, 0.3], [0.13, -0.4, 0.45], [0.44, -0.27, 0.35], [-0.46, 0.06, 0.3], [0.33, 0.1, 0.25], [0.46, 0.22, 0.5], [-0.35, 0.4, 0.4], [-0.08, 0.46, 0.3], [0.28, 0.43, 0.45]]

/** The same order around you as in the app, with even gaps, so that nobody covers anyone in so little room. */
function around(friends: Friend[]): Map<number, number> {
  const turn = 2 * Math.PI, of = (a: number) => ((a % turn) + turn) % turn, n = friends.length
  const sorted = [...friends].sort((a, b) => of(a.angle) - of(b.angle)), at = (i: number) => (turn * (i % n)) / n + (n % 4 ? 0 : Math.PI / n)
  const off = (shift: number) => sorted.reduce((sum, f, i) => sum + 1 - Math.cos(f.angle - at(i + shift)), 0)
  const best = sorted.map((_, i) => i).reduce((a, b) => (off(b) < off(a) ? b : a), 0)
  return new Map(sorted.map((f, i) => [f.id, at(i + best)]))
}

/** A friend as their photo or their alien. Until the app has made that picture, a small round one with eyes. */
function someone(f: Friend, close: number, x: number, y: number, r: number): Piece[] {
  const own = COLORS[f.color % COLORS.length], all = stamps.get(), face = all[faceStamp(f.id)], alien = all[alienStamp(f.id, f.color, moodOf(close))], disc = (color: string, by: number): Piece => ({ shape: 'circle', color, w: by * 2, h: by * 2, at: [x, y] })
  if (face) return [disc(own, r), disc(SKY, r - 1.25), { picture: face, w: (r - 2.25) * 2, h: (r - 2.25) * 2, round: r - 2.25, at: [x, y] }]
  if (alien) return [{ picture: alien, w: r * 2.2, h: r * 2.2, at: [x, y - r * 0.06] }]
  return [disc(own, r), ...[-0.3, 0.3].map((side): Piece => ({ shape: 'box', color: DARK, round: r * 0.12, w: r * 0.24, h: r * 0.34, at: [x + side * r, y] }))]
}

/** The map in a box of w by h. Closer is bigger and nearer, next to the others that are shown. */
function map(friends: Friend[], day: string, w: number, h: number, names: boolean): Piece {
  const close = friends.map((f) => closeness(f, day)), most = Math.max(...close), least = Math.min(...close), turned = around(friends), side = Math.min(w, h)
  const k = side * (names ? 0.85 : 1), me = k * 0.115, rest = k * 0.1 + (names ? 16 : 3), round = w < h * 1.5
  const high = (round ? side : h) / 2 - rest, wide = round ? high : w / 2 - rest - (names ? 14 : 0), most2 = high * 0.8 * Math.sin(Math.PI / Math.max(2, friends.length)) - 2
  const lines: Piece[] = [], bodies: Piece[] = [], all = stamps.get()
  for (const [i, f] of friends.entries()) {
    const near = most > least ? (close[i] - least) / (most - least) : 1, r = Math.min(most2, k * (0.1 + 0.04 * near)), angle = turned.get(f.id)!
    const edge = Math.hypot(Math.cos(angle) * wide, Math.sin(angle) * high), far = Math.max(me + r + 6, edge * (1 - 0.2 * near)), x = (Math.cos(angle) * wide * far) / edge, y = (Math.sin(angle) * high * far) / edge
    if (round) lines.push({ shape: 'circle', color: '#c3b9ea38', line: 0.75, w: far * 2, h: far * 2 })
    else {
      // In a wide one, small dots lead from you to them.
      const dots = Math.max(1, Math.round((far - me - r) / 7))
      for (let n = 1; n <= dots; n++) { const at = (me + ((far - me - r) * n) / (dots + 1)) / far; lines.push({ shape: 'circle', color: '#c3b9ea70', w: 1.8, h: 1.8, at: [x * at, y * at] }) }
    }
    bodies.push(...someone(f, close[i], x, y, r))
    if (names) bodies.push({ text: f.name, size: 11, weight: 'medium', color: '#ffffffd9', at: [x, y + (y < -9 ? -1 : 1) * (r + 8)] })
  }
  const mine = all[faceStamp(0)], star = all.star
  return { w, h, layers: [
    ...STARS.map(([x, y, see]): Piece => ({ shape: 'circle', color: WHITE, see, w: 1.2, h: 1.2, at: [x * w, y * h] })),
    ...lines,
    ...bodies,
    star ? { picture: star, w: me * 2, h: me * 2 } : { shape: 'circle', color: WARM, w: me * 2, h: me * 2 },
    ...(mine ? [{ picture: mine, w: me * 2 - 3, h: me * 2 - 3, round: me - 1.5 } satisfies Piece] : []),
  ] }
}

const MOST = { small: 4, medium: 6, large: 8 }
export const widgets: Widgets<Data> = {
  closest: {
    name: 'Closest friends',
    // From five in the afternoon the question is about today.
    hours: [17],
    draw: (d, at, { size, w, h }) => {
      if (size === 'circle' || size === 'wide') return null
      const day = today(at), about = dayToAsk(day, at.getHours()), asks = isDue(d, about), when = about === day ? 'today' : 'yesterday'
      const near = [...d.friends].sort((a, b) => closeness(b, day) - closeness(a, day)).slice(0, size === 'medium' && asks ? 4 : MOST[size])
      const base = { says: `Closest to you: ${near.map((f) => f.name).join(', ') || 'nobody yet'}.${asks ? ` Who did you talk to ${when}?` : ''}`, tap: 'question', back: SKY }
      if (!near.length) return { ...base, show: { text: 'Add your first friend', size: 17, color: WHITE, lines: 2, pad: 16 } }
      if (size === 'medium' && asks) return { ...base, show: { row: [
        { column: [{ text: `Who did you talk to ${when}?`, size: 19, color: WHITE, lines: 4 }, { space: true }, { text: 'Answer', size: 14, weight: 'semibold', color: DARK, w: 84, h: 32, fill: WARM, round: 16 }], align: 'start', w: 136, h: 'full', pad: 16 },
        map(near, day, w - 142, h, true),
      ] } }
      if (!asks || size === 'medium') return { ...base, show: map(near, day, w, h, size !== 'small') }
      return { ...base, show: { column: [map(near, day, w, h - 40, size === 'large'), { text: size === 'large' ? `Who did you talk to ${when}?` : `Who ${when}?`, size: 13, weight: 'semibold', color: DARK, w: size === 'large' ? 220 : w - 32, h: 28, fill: WARM, round: 14 }, { layers: [], h: 12 }] } }
    },
  },
}
