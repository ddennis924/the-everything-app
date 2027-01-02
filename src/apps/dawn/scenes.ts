/**
 * The little games for breathing. Each is a drawing in a square of 400 by 400 that only knows how much you breathed in (`i`),
 * how much of it you blew out (`o`), how hard you blow (`w`), all 0 to 1, and the time in seconds (`t`).
 * They run on the thread that draws, so each says 'worklet'.
 */
export type Look = 'warm' | 'water' | 'tone' | 'body' | 'line' | 'thin' | 'dots' | 'band'
/** One path for each look of the scene, and how well you see it where that isn't fully. */
export interface Frame { d: string[]; o?: number[] }
export interface Scene { id: string; /** What to do with it. */ say: string; looks: Look[]; draw: (i: number, o: number, t: number, w: number) => Frame }

function put(points: number[][], closed = false) {
  'worklet'
  let d = ''
  for (let k = 0; k < points.length; k++) d += `${k ? 'L' : 'M'}${points[k][0].toFixed(1)} ${points[k][1].toFixed(1)}`
  return d + (closed ? 'Z' : '')
}
function oval(x: number, y: number, rx: number, ry = rx) {
  'worklet'
  const a = Math.max(0.1, rx), b = Math.max(0.1, ry)
  return `M${(x - a).toFixed(1)} ${y.toFixed(1)}a${a.toFixed(1)} ${b.toFixed(1)} 0 1 0 ${(2 * a).toFixed(1)} 0a${a.toFixed(1)} ${b.toFixed(1)} 0 1 0 ${(-2 * a).toFixed(1)} 0Z`
}
/** From 0 to 1 while `v` goes from `a` to `b`, slow at both ends. */
function ease(a: number, b: number, v: number) {
  'worklet'
  const u = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return u * u * (3 - 2 * u)
}
/** Points of a shape, turned and put in its place. */
function turn(points: number[][], x: number, y: number, by: number) {
  'worklet'
  const c = Math.cos(by), s = Math.sin(by)
  return points.map((p) => [x + p[0] * c - p[1] * s, y + p[0] * s + p[1] * c])
}
/** Two closed eyes, or two open ones. */
function asleep(x: number, y: number, gap: number) {
  'worklet'
  let d = ''
  for (const side of [-1, 1]) d += `M${(x + side * gap - 7).toFixed(1)} ${y.toFixed(1)}q7 6 14 0`
  return d
}
function awake(x: number, y: number, gap: number) {
  'worklet'
  return oval(x - gap, y, 3.5, 4.5) + oval(x + gap, y, 3.5, 4.5)
}
function cloud(x: number, y: number, s: number) {
  'worklet'
  const a = (r: number, dx: number, dy: number) => `a${r * s} ${r * s} 0 0 1 ${dx * s} ${dy * s}`
  return `M${(x - 70 * s).toFixed(1)} ${(y + 20 * s).toFixed(1)}${a(24, 10, -44)}${a(34, 60, -18)}${a(30, 52, 22)}${a(22, 4, 40)}Z`
}
const GROUND = 366

/** The flame grows, leans over and goes out. */
function candle(i: number, o: number, t: number, w: number): Frame {
  'worklet'
  const lit = (0.42 + 0.58 * i) * (1 - o), high = 140 * lit * (1 - 0.25 * w), wide = 17 * (0.5 + 0.5 * lit) * Math.min(1, lit * 5), foot = 194
  const fire = (k: number, side: number) => {
    const u = k / 22
    return [200 + high * u ** 1.6 * (0.07 * Math.sin(t * 1.9 - u * 2) + w * (0.75 + 0.08 * Math.sin(t * 14 - u * 4))) + side * wide * Math.sin(Math.PI * u ** 0.6), foot - high * u]
  }
  const flame: number[][] = [], smoke: number[][] = [], rise = ease(0.6, 1, o)
  // The builder wants another name for every loop in one function.
  for (let n = 0; n <= 22; n++) flame.push(fire(n, 1))
  for (let m = 21; m > 0; m--) flame.push(fire(m, -1))
  for (let j = 0; j <= 24; j++) smoke.push([200 + (j / 24) ** 1.3 * 14 * Math.sin(j * 0.27 - t * 1.6), 188 - (130 * rise * j) / 24])
  return {
    d: [oval(200, foot - 45, 60 + 50 * lit), `M168 ${GROUND}V214q0 -8 8 -8h48q8 0 8 8V${GROUND}Z`, `M200 206q-2 -9 0 -18M90 ${GROUND}H310`, put(smoke), put(flame, true)],
    o: [0.16 * lit, 1, 1, rise * 0.7, 1],
  }
}

/** It opens up, and then the seeds fly off one after the other. */
function dandelion(i: number, o: number, t: number, w: number): Frame {
  'worklet'
  const x = 200 + 3 * Math.sin(t * 0.9) + 14 * w, y = 172, long = 40 + 34 * i
  let stalks = '', tips = ''
  for (let k = 0; k < 38; k++) {
    const a = k * 2.39996, near = 0.62 + 0.38 * ((k * 0.618) % 1), from = ((k * 0.382) % 1) * 0.7, gone = Math.max(0, (o - from) / 0.28)
    const far = gone * 250, ax = Math.cos(a) * long * near, ay = Math.sin(a) * long * near
    const ex = x + ax + far, ey = y + ay - gone * 46 * (0.4 + near) + (gone ? 8 * Math.sin(t * 1.4 + k + gone * 4) : 0)
    if (ex > 420) continue
    const bx = gone ? ex - 16 : x + Math.cos(a) * 7, by = gone ? ey + 14 : y + Math.sin(a) * 7
    stalks += put([[bx, by], [ex, ey]])
    for (const side of [-0.7, 0, 0.7]) {
      const b = Math.atan2(ey - by, ex - bx) + side
      stalks += put([[ex, ey], [ex + Math.cos(b) * 9, ey + Math.sin(b) * 9]])
    }
    if (gone) tips += oval(bx, by, 1.8)
  }
  return { d: [`M196 ${GROUND}Q190 270 ${x.toFixed(1)} ${y}M196 330q-30 -26 -52 -18q14 24 52 24M70 ${GROUND}H330`, stalks, oval(x, y, 8) + tips], o: [1, 0.85, 1] }
}

/** The sail fills and the boat leaves. */
function boat(i: number, o: number, t: number, w: number): Frame {
  'worklet'
  const x = 150 - 40 * i + 360 * o, y = 292 + 3 * Math.sin(t * 1.3), by = 0.03 * Math.sin(t) + 0.07 * w, belly = 8 - 14 * i * (1 - Math.min(1, w * 3)) + 46 * w
  const sail: number[][] = [], waves: string[] = []
  for (let k = 0; k <= 14; k++) { const u = k / 14; sail.push([4 + Math.sin(Math.PI * u) * belly + 66 * u, -150 + 128 * u]) }
  sail.push([4, -22])
  for (let n = 0; n < 3; n++) {
    const row: number[][] = []
    for (let m = 0; m <= 40; m++) row.push([m * 10, 318 + n * 20 + 4 * Math.sin(m * 0.55 + t * (1 - n * 0.2) + n * 2)])
    waves.push(put(row))
  }
  return { d: [oval(300, 110, 30), put(turn([[-64, -14], [66, -14], [46, 20], [-44, 20]], x, y, by), true), put(turn(sail, x, y, by), true), put(turn([[0, -14], [0, -160]], x, y, by)) + waves[0], waves[1] + waves[2]], o: [0.9, 1, 1, 1, 0.6] }
}

/** The steam grows, and blowing cools the tea. It wakes up from it. */
function tea(i: number, o: number, t: number, w: number): Frame {
  'worklet'
  let steam = ''
  for (let n = -1; n <= 1; n++) {
    const row: number[][] = []
    for (let k = 0; k <= 20; k++) { const u = k / 20; row.push([200 + n * 30 + u * 11 * Math.sin(u * 7 - t * 1.5 + n) + w * 120 * u * u, 238 - u * (50 + 110 * i) * (1 - 0.6 * o)]) }
    steam += put(row)
  }
  const up = o > 0.8
  return { d: [steam, `M272 272c46 -8 46 50 -14 48`, `M124 252q4 92 50 96h52q46 -4 50 -96Z`, oval(200, 252, 76, 13), oval(200, 254, 64, 8), `M110 ${GROUND - 8}H290` + (up ? 'M192 312q8 7 16 0' : asleep(200, 298, 22)), up ? awake(200, 298, 22) : ''], o: [0.8 * (1 - o), 1, 1, 1, 1, 1, 1] }
}

/** The soap bends in, and then a bubble grows out of the ring and floats off. */
function bubble(i: number, o: number, t: number, w: number): Frame {
  'worklet'
  const off = ease(0.86, 1, o), r = o ? 16 + 66 * Math.min(1, o / 0.86) : 0, x = 118 + r * 0.96 + off * 70, y = 226 - off * 80 + 3 * Math.sin(t), soft = 0.03 + 0.04 * w
  const rx = r * (1 + soft * Math.sin(t * 3)), ry = r * (1 - soft * Math.sin(t * 3)), bend = -16 * i * (1 - Math.min(1, o * 8))
  let small = ''
  for (let k = 0; k < 4; k++) { const from = 0.2 + k * 0.18, g = Math.max(0, o - from); if (g) small += oval(170 + k * 34 + g * 90, 170 - k * 12 - g * 130 + 4 * Math.sin(t + k), 5 + (k % 2) * 4) }
  const shine = r ? `M${(x - rx * 0.62).toFixed(1)} ${(y - ry * 0.2).toFixed(1)}Q${(x - rx * 0.5).toFixed(1)} ${(y - ry * 0.62).toFixed(1)} ${(x - rx * 0.1).toFixed(1)} ${(y - ry * 0.7).toFixed(1)}` : ''
  return { d: [r ? oval(x, y, rx, ry) : '', `M112 262L74 ${GROUND}`, oval(118, 226, 14, 36), off < 0.05 ? `M118 190Q${(118 + bend * 2).toFixed(1)} 226 118 262` : '', (r ? oval(x, y, rx, ry) : '') + small + shine], o: [0.2, 1, 1, 0.8, 1] }
}

/** Clouds come over the sleeping sun. Blow them away and it wakes up. */
function sun(i: number, o: number, t: number, w: number): Frame {
  'worklet'
  const up = o > 0.72, shine = ease(0.6, 1, o)
  let rays = ''
  for (let k = 0; k < 14; k++) { const a = (k * Math.PI) / 7, far = 82 + 20 * shine + 2 * Math.sin(t * 1.5 + k); rays += put([[200 + Math.cos(a) * 80, 180 + Math.sin(a) * 80], [200 + Math.cos(a) * far, 180 + Math.sin(a) * far]]) }
  const go = o * (1.02 + 0.02 * w), one = 40 + 104 * ease(0, 1, i) + go * 400 + 3 * Math.sin(t * 0.7), two = 372 - 104 * ease(0, 1, i) + go * 300 + 3 * Math.sin(t * 0.6 + 2)
  return {
    d: [oval(200, 180, 100 + 24 * shine), oval(200, 180, 64), rays, (up ? 'M190 200q10 9 20 0' : asleep(200, 180, 22)) + `M0 340Q110 290 220 330T400 322`, up ? awake(200, 180, 22) : '', cloud(two, 222, 1.05), cloud(one, 196, 1.25)],
    o: [0.1 + 0.1 * shine, 0.9, shine, 1, 1, 1, 1],
  }
}

/** A fish that fills up with air until it is round, and lets it all out. */
function fish(i: number, o: number, t: number, w: number): Frame {
  'worklet'
  const full = i * (1 - o), r = 46 + 62 * full, rx = r * (1.3 - 0.3 * full), ry = r * (0.78 + 0.22 * full), x = 214 - 46 * o, y = 186 + 5 * Math.sin(t * 0.9)
  let spikes = '', air = ''
  for (let k = 0; k < 18; k++) { const a = (k * Math.PI) / 9 + 0.17, c = Math.cos(a), s = Math.sin(a); if (c < 0.86 && c > -0.94) spikes += put([[x + c * rx, y + s * ry], [x + c * (rx + 4 + 14 * full), y + s * (ry + 4 + 14 * full)]]) }
  if (w > 0.02) for (let n = 0; n < 6; n++) { const u = (t * 0.55 + n / 6) % 1; air += oval(x + rx + 12 + u * 130, y + 6 - u * 46 + 7 * Math.sin(n * 2 + u * 5), 3 + u * 7) }
  const tail = 7 * Math.sin(t * (1.6 + 2 * Math.min(1, w * 2))), weed: string[] = []
  for (const [at, high] of [[70, 110], [92, 74], [330, 90]]) {
    const row: number[][] = []
    for (let m = 0; m <= 14; m++) row.push([at + 7 * (m / 14) * Math.sin(m * 0.5 - t), GROUND - (high * m) / 14])
    weed.push(put(row))
  }
  return {
    d: [weed.join(''), put([[x - rx + 4, y], [x - rx - 34, y - 24 + tail], [x - rx - 25, y + tail * 0.6], [x - rx - 34, y + 24 + tail]], true), spikes, oval(x, y, rx, ry), oval(x + rx * 0.42, y + ry * 0.24, 8 + 5 * full, 6 + 4 * full), oval(x + rx - 2, y + 4, 5, 5 + 3 * Math.min(1, w * 2)) + `M${(x - 16).toFixed(1)} ${(y + 8).toFixed(1)}q-20 ${(10 + tail).toFixed(1)} -4 22` + `M40 ${GROUND}H360`, oval(x + rx * 0.5, y - ry * 0.22, 4.5, 5.5), air],
    o: [0.7, 1, 1, 1, 0.55, 1, 1, 0.9],
  }
}

/** It is held back, and then it flies. */
function plane(i: number, o: number, t: number, w: number): Frame {
  'worklet'
  const way = (v: number) => [112 - 46 * i * (1 - v) + 372 * v, 262 - 150 * Math.sin(v * 2.1) + 16 * Math.sin(v * 9)]
  const [x, y] = way(o), [nx, ny] = way(Math.min(1.1, o + 0.02)), by = o > 0.01 ? Math.atan2(ny - y, nx - x) * 0.7 : -0.12 - 0.2 * i, bob = 3 * Math.sin(t * 1.2) + 2 * w * Math.sin(t * 9)
  let trail = ''
  for (let k = 0; k < 40; k++) { const v = k / 40; if (v < o - 0.06) trail += put([way(v), way(v + 0.012)]) }
  return { d: [cloud(300, 96 + 2 * Math.sin(t * 0.5), 0.5) + cloud(96, 140 + 2 * Math.sin(t * 0.6), 0.36), trail, put(turn([[56, 0], [-30, 4], [-34, 30]], x, y + bob, by), true), put(turn([[56, 0], [-52, -26], [-30, 4]], x, y + bob, by), true), `M40 ${GROUND}H360`], o: [0.6, 0.8, 1, 1, 1] }
}

/** Someone with full cheeks and a paper horn that rolls out. */
function horn(i: number, o: number, t: number, w: number): Frame {
  'worklet'
  const full = i * (1 - o), x = 92, y = 214 + 2 * Math.sin(t), from = x + 62, out = from + 190 * o, r = 9 + 27 * Math.sqrt(1 - o), rounds = 2.6 * (1 - o) * Math.PI * 2, roll: number[][] = [[from, y + 12], [out, y + 12 + 2 * w * Math.sin(t * 15)]]
  for (let k = 1; k <= 60; k++) { const a = (rounds * k) / 60, far = r * (1 - (0.7 * k) / 60); roll.push([out + Math.sin(a) * far, y + 12 + r - Math.cos(a) * far]) }
  const up = o > 0.8
  let notes = ''
  if (w > 0.02) for (let n = 0; n < 3; n++) { const u = (t * 0.45 + n / 3) % 1; notes += oval(190 + n * 46 + u * 20, 170 - u * 70, 5, 4) + put([[194.5 + n * 46 + u * 20, 170 - u * 70], [194.5 + n * 46 + u * 20, 148 - u * 70]]) }
  return {
    d: [put(roll), `M${x - 34} ${GROUND}q-4 -74 34 -80q38 6 34 80`, oval(x, y, 54 + 5 * full, 54), oval(x + 30, y + 14, 9 + 12 * full, 8 + 9 * full), put([[x + 50, y + 12], [from, y + 12]]) + (up ? '' : asleep(x + 16, y - 8, 17)) + `M${x - 12} ${(y - 53).toFixed(1)}q-4 -18 10 -22M${x} ${(y - 54).toFixed(1)}q4 -14 16 -14` + `M30 ${GROUND}H370`, (up ? awake(x + 16, y - 8, 17) : '') + notes],
    o: [1, 1, 1, 0.5, 1, 1],
  }
}

/** It hangs low, and the wind takes it up. */
function kite(i: number, o: number, t: number, w: number): Frame {
  'worklet'
  const up = ease(0, 1, o), x = 176 - 22 * i + 96 * up + 4 * Math.sin(t * 0.8), y = 250 + 22 * i - 168 * up + 3 * Math.sin(t * 1.1), by = 0.5 - 0.3 * up + 0.05 * Math.sin(t * (1 + 2 * Math.min(1, w * 2)))
  const at = turn([[0, -50], [36, -6], [0, 54], [-36, -6]], x, y, by), tail: number[][] = []
  let bows = ''
  for (let k = 0; k <= 26; k++) {
    const u = k / 26, px = at[2][0] - u * (20 + 50 * w) + 12 * u * Math.sin(u * 9 - t * 2.2), py = at[2][1] + u * (88 - 40 * w)
    tail.push([px, py])
    if (k && k % 8 === 0) bows += put([[px - 8, py - 5], [px + 8, py + 5], [px + 8, py - 5], [px - 8, py + 5]], true)
  }
  return { d: [`M70 ${GROUND - 4}Q${(x - 20 - 30 * (1 - up)).toFixed(1)} ${(GROUND - 20 * up).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}` + put(tail), bows, put(at, true), put([at[0], at[1], at[2]], true), put([at[0], at[2]]) + put([at[3], at[1]]) + `M30 ${GROUND}Q200 ${GROUND - 22} 370 ${GROUND}`], o: [0.9, 1, 1, 0.7, 1] }
}

/** A glass of water that empties with `o`. Not a game: it belongs to the water. */
function glass(i: number, o: number, t: number): Frame {
  'worklet'
  const top = 132 + 184 * o, half = (y: number) => 51 + (20 * (330 - y)) / 240, water: number[][] = []
  for (let k = 0; k <= 20; k++) { const u = k / 10 - 1; water.push([200 + u * half(top), top + 5 * Math.sin(Math.min(1, o * 8) * Math.PI) * Math.sin(u * 4 + t * 6)]) }
  water.push([200 + half(318), 318], [200 - half(318), 318])
  return { d: ['M122 90L142 322q1 8 9 8h98q8 0 9 -8L278 90Z', o < 0.99 ? put(water, true) : '', 'M122 90L142 322q1 8 9 8h98q8 0 9 -8L278 90M146 120L158 262M90 330H310'], o: [1, 0.75, 1] }
}
export const GLASS: Scene = { id: 'glass', say: '', looks: ['body', 'water', 'line'], draw: glass }

/** You in the middle and friends around you. It stands still. */
function friends(): Frame {
  'worklet'
  const who = [[72, 2.5, 19], [72, 5.6, 16], [118, 0.5, 23], [118, 3.9, 18], [164, 1.9, 21], [164, 4.9, 25]]
  let bodies = '', faces = ''
  for (const [far, a, r] of who) {
    const x = 200 + Math.cos(a) * far, y = 200 + Math.sin(a) * far
    bodies += oval(x, y, r * 1.08, r)
    faces += oval(x - r * 0.34, y - 1, 2, 2.8) + oval(x + r * 0.34, y - 1, 2, 2.8)
  }
  return { d: [oval(200, 200, 72) + oval(200, 200, 118) + oval(200, 200, 164), oval(200, 200, 48), oval(200, 200, 26), bodies, faces], o: [0.5, 0.16, 1, 1, 1] }
}
export const ORBIT: Scene = { id: 'orbit', say: '', looks: ['thin', 'warm', 'warm', 'body', 'dots'], draw: friends }

export const SCENES: Scene[] = [
  { id: 'candle', say: 'Blow it out', looks: ['warm', 'body', 'line', 'thin', 'warm'], draw: candle },
  { id: 'dandelion', say: 'Blow the seeds', looks: ['line', 'thin', 'dots'], draw: dandelion },
  { id: 'boat', say: 'Blow the sail', looks: ['warm', 'tone', 'body', 'line', 'thin'], draw: boat },
  { id: 'tea', say: 'Blow on the tea', looks: ['thin', 'line', 'body', 'body', 'warm', 'line', 'dots'], draw: tea },
  { id: 'bubble', say: 'Blow a bubble', looks: ['warm', 'line', 'line', 'thin', 'line'], draw: bubble },
  { id: 'sun', say: 'Blow the clouds away', looks: ['warm', 'warm', 'line', 'line', 'dots', 'tone', 'body'], draw: sun },
  { id: 'fish', say: 'Blow the air out', looks: ['thin', 'tone', 'line', 'body', 'warm', 'line', 'dots', 'thin'], draw: fish },
  { id: 'plane', say: 'Blow the plane', looks: ['thin', 'thin', 'tone', 'body', 'line'], draw: plane },
  { id: 'horn', say: 'Blow the horn', looks: ['band', 'tone', 'body', 'warm', 'line', 'dots'], draw: horn },
  { id: 'kite', say: 'Blow the kite up', looks: ['thin', 'warm', 'body', 'warm', 'line'], draw: kite },
]
/** `many` games at random, and none that you had lately. `had` has the newest first. */
export function pick(many: number, had: string[] = [], random = Math.random): Scene[] {
  const late = had.slice(0, SCENES.length - many), from = SCENES.filter((x) => !late.includes(x.id)), out: Scene[] = []
  while (out.length < many && from.length) out.push(...from.splice(Math.floor(random() * from.length), 1))
  return out
}
