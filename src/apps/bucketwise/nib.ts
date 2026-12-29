// A scratchy pen. It takes clean SVG paths and redraws them the way a hand would:
// a little off course, thick in some places and thin in others.

type Point = [number, number]
interface Line { points: Point[]; closed: boolean }

const STEP = 5
const near = (a: Point, b: Point) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 0.4

/** Splits a path into runs of points about 5 apart. Knows every SVG command but arcs. */
export function flatten(d: string): Line[] {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? []
  const lines: Line[] = []
  let i = 0, command = '', x = 0, y = 0, startX = 0, startY = 0, cx = 0, cy = 0, last = '', line: Line | null = null
  const num = () => Number(tokens[i++])
  const add = (px: number, py: number) => {
    if (!line!.points.length || !near(line!.points.at(-1)!, [px, py])) line!.points.push([px, py])
    x = px
    y = py
  }
  const curve = (at: (t: number) => Point, length: number) => {
    const n = Math.max(2, Math.ceil(length / STEP))
    for (let s = 1; s <= n; s++) add(...at(s / n))
  }
  const straight = (px: number, py: number) => {
    const ox = x, oy = y
    curve((t) => [ox + (px - ox) * t, oy + (py - oy) * t], Math.hypot(px - ox, py - oy))
  }
  const quad = (ax: number, ay: number, px: number, py: number) => {
    const ox = x, oy = y
    curve((t) => { const u = 1 - t; return [u * u * ox + 2 * u * t * ax + t * t * px, u * u * oy + 2 * u * t * ay + t * t * py] }, Math.hypot(ax - ox, ay - oy) + Math.hypot(px - ax, py - ay))
    cx = ax
    cy = ay
  }
  const cubic = (ax: number, ay: number, bx: number, by: number, px: number, py: number) => {
    const ox = x, oy = y
    curve((t) => { const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, e = t * t * t; return [a * ox + b * ax + c * bx + e * px, a * oy + b * ay + c * by + e * py] }, Math.hypot(ax - ox, ay - oy) + Math.hypot(bx - ax, by - ay) + Math.hypot(px - bx, py - by))
  }
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) command = tokens[i++]
    const kind = command.toUpperCase(), rel = command !== kind, ox = rel ? x : 0, oy = rel ? y : 0
    if (kind === 'M') {
      startX = ox + num()
      startY = oy + num()
      line = { points: [], closed: false }
      lines.push(line)
      add(startX, startY)
      command = rel ? 'l' : 'L'
    } else if (kind === 'Z') {
      straight(startX, startY)
      line!.closed = true
      if (tokens[i] && !/[mM]/.test(tokens[i])) { line = { points: [], closed: false }; lines.push(line); add(startX, startY) }
    } else if (kind === 'L') straight(ox + num(), oy + num())
    else if (kind === 'H') straight(ox + num(), y)
    else if (kind === 'V') straight(x, oy + num())
    else if (kind === 'Q') quad(ox + num(), oy + num(), ox + num(), oy + num())
    else if (kind === 'T') quad(/[QT]/.test(last) ? 2 * x - cx : x, /[QT]/.test(last) ? 2 * y - cy : y, ox + num(), oy + num())
    else if (kind === 'C' || kind === 'S') {
      const [ax, ay] = kind === 'C' ? [ox + num(), oy + num()] : /[CS]/.test(last) ? [2 * x - cx, 2 * y - cy] : [x, y]
      const bx = ox + num(), by = oy + num()
      cubic(ax, ay, bx, by, ox + num(), oy + num())
      cx = bx
      cy = by
    }
    else throw new Error(`The pen can't draw ${command}`)
    last = kind
  }
  return lines
}

/** Smooth and repeatable, so a drawing looks the same each time and two lines that meet still meet. */
const drift = (x: number, y: number, seed: number) => Math.sin(x * 0.11 + y * 0.067 + seed) * 0.6 + Math.sin(x * 0.043 - y * 0.13 + seed * 2.3) * 0.7 + Math.sin(x * 0.31 + y * 0.27 + seed * 5.1) * 0.3
const n1 = (n: number) => Math.round(n * 10) / 10

/** The path of an inked line. Fill it: the outline already has the width in it. */
export function nib(d: string, width = 2, shake = 1): string {
  return flatten(d).map(({ points, closed }, index) => {
    const p = points.map(([x, y]): Point => [x + drift(x, y, 1) * shake, y + drift(x, y, 7) * shake])
    if (closed && p.length > 2 && near(p[0], p.at(-1)!)) p.pop()
    const n = p.length
    if (n < 2) return ''
    const one: Point[] = [], other: Point[] = []
    p.forEach(([x, y], i) => {
      const a = p[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = p[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]
      const dx = b[0] - a[0], dy = b[1] - a[1], length = Math.hypot(dx, dy) || 1
      // Pressed harder on the way down, lifted at both ends.
      const press = 0.5 + 0.28 * (1 + drift(x * 1.7, y * 1.7, index + 3)) + (dy > 0 ? 0.12 : 0)
      const lift = closed ? 1 : Math.min(1, 0.35 + Math.min(i, n - 1 - i) * 0.4)
      const half = (width * Math.max(0.35, press) * lift) / 2
      one.push([x - (dy / length) * half, y + (dx / length) * half])
      other.push([x + (dy / length) * half, y - (dx / length) * half])
    })
    const ring = (list: Point[]) => 'M' + list.map(([x, y]) => `${n1(x)} ${n1(y)}`).join('L') + 'z'
    return closed ? ring(one) + ring(other.reverse()) : ring([...one, ...other.reverse()])
  }).join('')
}

/** The same wobble without a line, for the color under it. */
export const wobble = (d: string, shake = 1) => flatten(d).map(({ points }) => 'M' + points.map(([x, y]) => `${n1(x + drift(x, y, 1) * shake)} ${n1(y + drift(x, y, 7) * shake)}`).join('L') + 'z').join('')

/** A closed shape through these points, or an open line. */
export function through(points: Point[], closed = true): string {
  const n = points.length, at = (i: number) => points[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))]
  let d = `M${points[0][0]} ${points[0][1]}`
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    d += `C${b[0] + (c[0] - a[0]) / 6} ${b[1] + (c[1] - a[1]) / 6} ${c[0] - (e[0] - b[0]) / 6} ${c[1] - (e[1] - b[1]) / 6} ${c[0]} ${c[1]}`
  }
  return d + (closed ? 'z' : '')
}
export const oval = (x: number, y: number, rx: number, ry: number) => through([[x + rx, y], [x + rx * 0.71, y + ry * 0.71], [x, y + ry], [x - rx * 0.71, y + ry * 0.71], [x - rx, y], [x - rx * 0.71, y - ry * 0.71], [x, y - ry], [x + rx * 0.71, y - ry * 0.71]])
/** Short slanted strokes that shade the space between two points. */
export const hatch = (x: number, y: number, w: number, h: number, gap = 5, slant = 0.7) => {
  let d = ''
  for (let i = 0, t = 0; t < h; i++, t += gap) d += `M${x + ((i * 7) % 4)} ${y + t}l${-w * (0.7 + ((i * 5) % 4) * 0.12)} ${w * slant}`
  return d
}
