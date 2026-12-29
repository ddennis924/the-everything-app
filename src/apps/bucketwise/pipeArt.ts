// The drawings for the pipe at the top of a month, as SVG text. Flat, bright shapes, lit from the top left.
// Nothing here moves by itself: Pipe.tsx moves whole drawings around, so iOS never has to redraw them.

const day = {
  sky: '#8fdcf0', skyLow: '#d8f5ee', cloud: '#ffffff', city: '#a9dce6', hill: '#a8dd7c', hillMid: '#8fd16a', hillNear: '#7cc45a', leaf: '#6fbf5a', trunk: '#8a6a4a', flower: '#ffffff', shadow: '#1f5a3c',
  pipe: '#ffffff', glass: '#ffffff', band: '#ff7d6b', bandDark: '#e25f4e', crack: '#5f7f93', water: '#38aee8', shine: '#c9f0ff', pool: '#45b4e6', rim: '#fff2d8', tiles: '#bfe9f2', tileLine: '#9fd8e6',
  text: '#1f3344', over: '#8e0f33',
}
const night: typeof day = {
  sky: '#1b2150', skyLow: '#4a4a8c', cloud: '#5a62a3', city: '#343c78', hill: '#33665f', hillMid: '#2a5853', hillNear: '#214a49', leaf: '#2d6f5c', trunk: '#54445a', flower: '#b9b5e6', shadow: '#0a1a2a',
  pipe: '#b9c4ea', glass: '#8f9bd6', band: '#e0685a', bandDark: '#b84c42', crack: '#3a4478', water: '#2f98d6', shine: '#a5ddf8', pool: '#1f6fae', rim: '#a9a0c9', tiles: '#2f4f80', tileLine: '#26426d',
  text: '#f4f6ff', over: '#ffb0b8',
}
export type Paint = typeof day
export const paint = (dark: boolean): Paint => (dark ? night : day)

/** Where everything stands, in drawing units. The drawing is 390 wide, and wider screens see more park. */
export interface Place { left: number; width: number; height: number }
export const AT = {
  /** The inside of the pipe. */ pipe: 78, bore: 46, wall: 7,
  /** The upright end of the pipe. */ drain: 362, drainBore: 30,
  /** Where the back and the front row stand. */ far: 330, near: 484,
  /** The edge of the pool, its surface, and where the page begins. */ pool: 536, surface: 554, end: 688,
}
export const BASE = AT.pipe + AT.bore

const svg = (x: number, y: number, w: number, h: number, inside: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}">${inside}</svg>`
const rect = (x: number, y: number, w: number, h: number, fill: string, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`
const range = (n: number) => Array.from({ length: n }, (_, i) => i)

export const CLOUD = { w: 74, h: 40 }
export const cloud = (p: Paint) => svg(0, 0, 74, 40, `<path d="M16 36q-16 0 -16 -12q0 -12 14 -12q4 -14 20 -12q12 2 14 12q16 -2 16 12q0 12 -14 12z" fill="${p.cloud}" opacity=".8"/>`)

const tree = (p: Paint, x: number, y: number, k: number) =>
  `<g transform="translate(${x} ${y}) scale(${k})">${rect(-3.5, -24, 7, 26, p.trunk, 3)}<ellipse cy="-46" rx="21" ry="28" fill="${p.leaf}"/><ellipse cx="-6" cy="-54" rx="7" ry="11" fill="#fff" opacity=".18"/></g>`
const flower = (p: Paint, x: number, y: number) =>
  `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map((a) => `<circle cy="-4" r="3" fill="${p.flower}" transform="rotate(${a})"/>`).join('')}<circle r="2.4" fill="#ffc93c"/></g>`

/** Skyline, hills, trees and the empty pool. The sky behind it is a plain gradient. */
export function park(p: Paint, { left: l, width: w, height: h }: Place): string {
  const r = l + w, towers = [90, 60, 110, 70, 95, 64, 104, 72, 120, 84, 58, 106, 76]
  const first = Math.floor(l / 44)
  const out = (r - 390) / 2 > 40 ? tree(p, -70, AT.far - 16, 1.2) + tree(p, 470, AT.far - 14, 1.2) : ''
  return svg(l, 0, w, h, `
  ${range(Math.ceil(w / 44) + 1).map((i) => { const n = first + i, t = towers[((n % 13) + 13) % 13]; return rect(n * 44 - 4, AT.far - 40 - t, 38, t + 40, p.city, 4) }).join('')}
  <path d="M${l} ${AT.far - 48}Q60 ${AT.far - 78} 170 ${AT.far - 62}T${r} ${AT.far - 60}V${AT.pool}H${l}z" fill="${p.hill}"/>
  ${tree(p, 18, AT.far - 30, 0.95)}${tree(p, 104, AT.far - 46, 0.72)}${tree(p, 334, AT.far - 40, 0.85)}${out}
  <path d="M${l} ${AT.far - 6}Q90 ${AT.far - 24} 210 ${AT.far - 12}T${r} ${AT.far - 14}V${AT.pool}H${l}z" fill="${p.hillMid}"/>
  <path d="M${l} ${AT.near - 34}Q80 ${AT.near - 58} 200 ${AT.near - 46}T${r} ${AT.near - 48}V${AT.pool + 2}H${l}z" fill="${p.hillNear}"/>
  ${flower(p, 130, AT.near - 22)}${flower(p, 12, AT.near + 36)}${flower(p, 250, AT.near - 28)}${flower(p, 330, AT.near + 38)}
  ${rect(l, AT.pool, w, 9, p.rim)}${rect(l, AT.pool + 9, w, h - AT.pool, p.tiles)}${range(6).map((i) => `<path d="M${l} ${AT.pool + 28 + i * 18}H${r}" stroke="${p.tileLine}" stroke-width="2"/>`).join('')}`)
}

/** Water still in the pipe: `flow` is how deep it is after each leak, from 0 to 1. */
export function pipeWater(p: Paint, { left: l, width: w }: Place, start: number, leaks: { x: number; flow: number }[]): string {
  const y = (flow: number) => BASE - AT.bore * 0.94 * Math.max(0, Math.min(1, flow)), last = leaks.at(-1)?.flow ?? start
  const half = Math.min(AT.drainBore, last * AT.bore * 1.3) / 2, end = AT.drain + half
  const steps = leaks.map((d, i) => { const before = y(i ? leaks[i - 1].flow : start), after = y(d.flow); return `L${d.x - 20} ${before}C${d.x} ${before} ${d.x - 2} ${after} ${d.x + 16} ${after}` }).join('')
  const bend = Math.min(20, BASE - y(last))
  return svg(l, 0, w, AT.pool, `<path d="M${l - 5} ${y(start)}${steps}L${end - bend} ${y(last)}Q${end} ${y(last)} ${end} ${y(last) + bend}V${BASE}H${l - 5}z" fill="${p.water}"/>`)
}

/** The clear pipe, drawn over the water, with a crack above everyone who drinks from it. */
export function glassPipe(p: Paint, { left, width, height }: Place, cracks: { x: number; width: number }[]): string {
  const l = left - 12, t = AT.pipe, b = BASE, x0 = AT.drain - AT.drainBore / 2, x1 = AT.drain + AT.drainBore / 2, foot = AT.pool - 14, v = AT.wall / 2
  const band = (x: number) => rect(x - 7, t - 13, 14, AT.bore + 26, p.band, 5) + rect(x + 3, t - 13, 4, AT.bore + 26, p.bandDark, 2)
  const cuff = (y: number) => rect(x0 - 13, y, AT.drainBore + 26, 14, p.band, 5) + rect(x0 - 13, y + 10, AT.drainBore + 26, 4, p.bandDark, 2)
  const crack = ({ x, width: w }: { x: number; width: number }) => {
    const a = w / 2 + 2
    return `<path d="M${x - a - 2} ${b - 1}L${x - a + 2} ${b + 4}L${x - a - 1} ${b + 8}H${x + a + 1}L${x + a - 2} ${b + 4}L${x + a + 2} ${b - 1}z" fill="${p.water}"/>
    <path d="M${x - a - 1} ${b + 1}l-6 3 -3 -4 -7 5M${x + a + 1} ${b + 2}l5 3 4 -5 6 3M${x - a - 1} ${b}l-4 -8 4 -5 -3 -7M${x + a + 1} ${b}l5 -6 -2 -6" fill="none" stroke="${p.crack}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`
  }
  return svg(left, 0, width, height, `
  <path d="M${l} ${t - v}H${x1 - 26}Q${x1 + v} ${t - v} ${x1 + v} ${t + 30}V${foot}H${x0 - v}V${b + v}H${l}z" fill="${p.glass}" opacity=".22"/>
  <path d="M${l} ${t - v}H${x1 - 26}Q${x1 + v} ${t - v} ${x1 + v} ${t + 30}V${foot}M${x0 - v} ${foot}V${b + v}H${l}" fill="none" stroke="${p.pipe}" stroke-width="${AT.wall}" stroke-linejoin="round"/>
  <path d="M${l} ${t + 7}H${x1 - 30}" stroke="${p.pipe}" stroke-width="4" opacity=".6" stroke-linecap="round"/><path d="M${x0 + 5} ${b + 34}V${foot - 24}" stroke="${p.pipe}" stroke-width="3" opacity=".5" stroke-linecap="round"/>
  ${cracks.map(crack).join('')}${band(18)}${band(AT.drain - 34)}${cuff(b + 14)}${cuff(foot - 10)}`)
}

export type Mood = 'thirsty' | 'full' | 'over'
const INK = '#23384a'
const LOOKS: Record<string, [body: string, dark: string]> = {
  housing: ['#7b6cd9', '#5f50bd'], groceries: ['#63c34a', '#469f31'], utilities: ['#ff9d3c', '#dd7a1b'], dining: ['#ff6f91', '#da4a6e'], loans: ['#c77be6', '#a358c4'], rest: ['#ffd23d', '#dba90e'],
  shopping: ['#ff8a6b', '#dd6446'], transport: ['#5a9cf0', '#3f7bcc'], services: ['#4fc9b0', '#33a68e'], medical: ['#f58fc0', '#d26a9d'],
}
const OTHERS = ['transport', 'services', 'shopping', 'medical', 'loans']
const look = (id: string) => LOOKS[id] ?? LOOKS[OTHERS[[...id].reduce((n, ch) => n + ch.charCodeAt(0), 0) % OTHERS.length]]

/** What some of them hold, drawn around the hand. */
const PROPS: Record<string, string> = {
  groceries: `<g transform="rotate(24)"><path d="M-6 -7Q0 -12 6 -7L0 16z" fill="#ff8a34"/><path d="M0 -8q-7 -5 -6 -10q5 2 6 8q0 -7 4 -9q3 5 -4 11z" fill="#3b9a3a"/></g>`,
  dining: `<path d="M-12 -3a12 10 0 0 1 24 0z" fill="#f0a246"/>${rect(-13, -3, 26, 4, '#5fbf4b', 2)}${rect(-12, 1, 24, 4, '#8a4a2b', 2)}<path d="M-12 5h24q0 6 -6 6h-12q-6 0 -6 -6z" fill="#f0a246"/>`,
  utilities: `<circle cy="-11" r="11" fill="#fff0a6"/><path d="M-4 -12l4 5 4 -5M0 -7V0" stroke="#e8a92e" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>${rect(-5, -1, 10, 9, '#8296a6', 2.5)}`,
  loans: `<g transform="rotate(10)">${rect(-9, -15, 19, 25, '#fff', 2.5)}<path d="M-5 -9H6M-5 -3H6M-5 3H1" stroke="#9db3c4" stroke-width="2.4" stroke-linecap="round"/></g>`,
  shopping: `<path d="M-5 1V-4a5 5 0 0 1 10 0V1" stroke="#2f7f8f" stroke-width="2.6" fill="none"/><path d="M-10 0H10L12 20H-12z" fill="#49b8c9"/>`,
  rest: `<path d="M0 0Q5 -16 3 -30" stroke="#8a7b45" stroke-width="1.6" fill="none"/><ellipse cx="4" cy="-44" rx="11.5" ry="14" fill="#ff5f5f"/><path d="M-1 -51q2 -4 6 -4" stroke="#ffb7b0" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
}

/** How big a character's drawing is, and where its mouth is. `size` runs from 0 to 1. */
export function shape(size: number) {
  const w = 44 + 54 * size, h = w * 1.16 + 20, mouth = w * 0.33
  return { w, h, mouth, mouthY: -h + mouth * 0.62, box: { x: -w / 2 - 32, y: -h - 32, w: w + 64, h: h + 52 } }
}

const eyes = (mood: Mood, y: number, r: number) => [-1, 1].map((s) => {
  const x = s * r * 1.05
  if (mood === 'full') return `<path d="M${x - r * 0.7} ${y + r * 0.25}q${r * 0.7} ${-r * 1.1} ${r * 1.4} 0" fill="none" stroke="${INK}" stroke-width="2.8" stroke-linecap="round"/>`
  if (mood === 'over') return `<path d="M${x + s * r * 0.6} ${y - r * 0.6}l${-s * r * 1.1} ${r * 0.6}l${s * r * 1.1} ${r * 0.6}" fill="none" stroke="${INK}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x * 0.86}" cy="${y - r * 0.34}" r="${r * 0.44}" fill="${INK}"/>`
}).join('')

/** Someone drinking, feet at 0, 0. The belly shows how much of its plan is used, when there is one. */
export function drinker(p: Paint, id: string, size: number, mood: Mood, used: number | null): string {
  const { w, h, mouth: m, mouthY: y, box } = shape(size), [c, d] = look(id), a = w / 2, r = Math.max(6, w * 0.115), ey = y + m * 0.75 + r * 0.9
  const bw = w * 0.3, bh = Math.min(h * 0.23, w * 0.26), by = -h * 0.26, level = by + bh - 2 * bh * Math.min(1, used ?? 0), hx = a + 12, hy = -h * 0.6
  const line = `stroke="${d}" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-linejoin="round"`
  return svg(box.x, box.y, box.w, box.h, `
  <ellipse cy="11" rx="${w * 0.62}" ry="5" fill="${p.shadow}" opacity=".2"/>${mood === 'over' ? `<ellipse cy="12" rx="${w * 0.8}" ry="7" fill="${p.water}"/><ellipse cx="-8" cy="11" rx="${w * 0.3}" ry="2" fill="${p.shine}"/>` : ''}
  <path d="M${-w * 0.18} -3V10h-6M${w * 0.18} -3V10h6" ${line}/>
  <path d="${mood === 'over' ? `M${-a + 3} ${-h * 0.42}q-13 -16 -9 -30` : `M${-a + 3} ${-h * 0.42}q-13 6 -4 ${h * 0.2}`}" ${line}/>
  <path d="M${-a} ${-h + a}A${a} ${a} 0 0 1 ${a} ${-h + a}V${-w * 0.46}Q${a} 0 ${w * 0.12} 0H${-w * 0.12}Q${-a} 0 ${-a} ${-w * 0.46}z" fill="${c}"/>
  <path d="M${-w * 0.36} ${-h + w * 0.5}A${w * 0.36} ${w * 0.36} 0 0 1 ${-w * 0.17} ${-h + w * 0.17}" stroke="#fff" opacity=".45" stroke-width="${Math.max(3, w * 0.06)}" fill="none" stroke-linecap="round"/>
  <ellipse cy="${y}" rx="${m}" ry="${m * 0.6}" fill="#7d2340"/><path d="M${-m * 0.6} ${y + m * 0.38}Q0 ${y - m * 0.1} ${m * 0.6} ${y + m * 0.38}Q0 ${y + m * 0.78} ${-m * 0.6} ${y + m * 0.38}z" fill="#ff8f8f"/>
  ${used === null ? `<ellipse cy="${by}" rx="${bw}" ry="${bh}" fill="#fff" opacity=".22"/>` : `<clipPath id="belly-${id}"><ellipse cy="${by}" rx="${bw}" ry="${bh}"/></clipPath><ellipse cy="${by}" rx="${bw}" ry="${bh}" fill="#fff" opacity=".9"/><g clip-path="url(#belly-${id})"><path d="M${-bw} ${level}q${bw / 2} -4 ${bw} 0t${bw} 0V0H${-bw}z" fill="${p.water}"/></g>`}
  ${eyes(mood, ey, r)}${[-1, 1].map((s) => `<ellipse cx="${s * (r * 2 + 4)}" cy="${ey + r * 0.9}" rx="${r * 0.5}" ry="${r * 0.32}" fill="${d}" opacity=".55"/>`).join('')}
  ${id === 'housing' ? `<path d="M${-w * 0.2} ${ey + r * 1.9}q${w * 0.1} -9 ${w * 0.2} 0q${w * 0.1} -9 ${w * 0.2} 0q${-w * 0.06} 9 ${-w * 0.2} 3q${-w * 0.14} 6 ${-w * 0.2} -3z" fill="#3c2f7d"/>` : ''}
  ${PROPS[id] ? `<g transform="translate(${hx} ${hy})">${PROPS[id]}</g>` : ''}<path d="M${a - 3} ${-h * 0.42}Q${hx} ${-h * 0.4} ${hx - 1} ${hy + 5}" ${line}/>`)
}

export const SWIMMER = { w: 80, h: 72, line: 54 }
/** You: floating after a good month, worried when more went out than came in, stranded when nothing is saved. */
export function swimmer(p: Paint, state: 'good' | 'worried' | 'dry'): string {
  const body = '#35c4b9', limb = `stroke="#1d9c93" stroke-width="4.5" fill="none" stroke-linecap="round"`
  if (state === 'dry') return svg(-40, -54, 80, 72, `<ellipse cy="13" rx="22" ry="4" fill="${p.shadow}" opacity=".2"/><path d="M-8 2V12h-5M8 2V12h5" ${limb}/><path d="M-19 -28A19 19 0 0 1 19 -28V-10Q19 4 6 4H-6Q-19 4 -19 -10z" fill="${body}"/>${eyes('thirsty', -28, 6)}<path d="M-6 -13q6 -6 12 0" stroke="${INK}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`)
  return svg(-40, -54, 80, 72, `<path d="M-17 -14Q-30 -22 -27 -33M17 -14q12 -2 15 -9" ${limb}/><path d="M-17 -30A17 17 0 0 1 17 -30V4H-17z" fill="${body}"/>
  ${state === 'worried' ? `${eyes('thirsty', -29, 5.6)}<path d="M-6 -17H6" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>` : `${rect(-15, -35, 13.5, 10, INK, 4.5)}${rect(1.5, -35, 13.5, 10, INK, 4.5)}<path d="M-3 -32H3" stroke="${INK}" stroke-width="2.5"/><path d="M-7 -20q7 8 14 0" stroke="${INK}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`}
  <ellipse cy="1" rx="33" ry="10" fill="#ff6f61"/>${[-24, -8, 8, 24].map((x) => `<ellipse cx="${x}" cy="${4 - Math.abs(x) / 12}" rx="5" ry="6" fill="#fff" opacity=".9"/>`).join('')}<path d="M-17 -5Q0 3 17 -5Q17 -9 0 -9T-17 -5z" fill="${body}"/>`)
}

/** One wave is this wide, so moving the water by it loops without a jump. */
export const WAVE = 66
export function waves(p: Paint, width: number, height: number): string {
  const n = Math.ceil(width / WAVE), top = `M0 7${`q${WAVE / 4} -8 ${WAVE / 2} 0t${WAVE / 2} 0`.repeat(n)}`
  return svg(0, 0, width, height, `<path d="${top}V${height}H0z" fill="${p.pool}"/><path d="${top}" fill="none" stroke="${p.shine}" stroke-width="3"/>`)
}
