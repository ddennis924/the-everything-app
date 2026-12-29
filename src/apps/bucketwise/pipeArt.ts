// The drawings for the pipe at the top of a month, as SVG text. Flat, bright shapes, lit from the top left.
// Nothing here moves by itself: Pipe.tsx moves whole drawings around, so iOS never has to redraw them.

const day = {
  sky: '#ffdfcb', skyLow: '#e6dcfb', cloud: '#fffaf4', city: '#e3d3ea', hill: '#f3e3c9', hillMid: '#eed8b6', hillNear: '#e8cda3', leaf: '#b9c79a', trunk: '#c79f7c', flower: '#fffaf4', shadow: '#2b2928',
  pipe: '#fffaf4', glass: '#ffffff', band: '#f0926f', bandDark: '#dd7a57', crack: '#2b2928', water: '#8db4f0', shine: '#e4eeff', pool: '#a3c1f4', deep: '#7d9fe8', rim: '#fffaf4', tiles: '#dfe6f6', tileLine: '#c7d2ea',
  text: '#2b2928', over: '#a02a18', line: '#2b2928',
}
const night: typeof day = {
  sky: '#1b2150', skyLow: '#4a4a8c', cloud: '#5a62a3', city: '#343c78', hill: '#33665f', hillMid: '#2a5853', hillNear: '#214a49', leaf: '#2d6f5c', trunk: '#54445a', flower: '#b9b5e6', shadow: '#0a1a2a',
  pipe: '#b9c4ea', glass: '#8f9bd6', band: '#e0685a', bandDark: '#b84c42', crack: '#3a4478', water: '#2f98d6', shine: '#a5ddf8', pool: '#1f6fae', deep: '#0f2f63', rim: '#a9a0c9', tiles: '#2f4f80', tileLine: '#26426d',
  text: '#f4f6ff', over: '#ffb0b8', line: '#0e1030',
}
export type Paint = typeof day
export const paint = (dark: boolean): Paint => (dark ? night : day)

/** Where everything stands, in drawing units. The drawing is 390 wide, and wider screens see more park. */
export interface Place { left: number; width: number; height: number }
export const AT = {
  /** The inside of the pipe. */ pipe: 78, bore: 46, wall: 7,
  /** The upright end of the pipe. */ drain: 362, drainBore: 30,
  /** Where the back and the front row stand. */ far: 330, near: 484,
  /** The edge of the pool, its surface, and where the page begins. */ pool: 536, surface: 554, end: 664,
}
/** How much bigger than its units the drawing is on this screen. Wide screens get more park at the sides, not a giant drawing. */
export const sceneScale = (width: number) => Math.min(width / 390, 1.25)
export const BASE = AT.pipe + AT.bore

export const svg = (x: number, y: number, w: number, h: number, inside: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}">${inside}</svg>`
export const rect = (x: number, y: number, w: number, h: number, fill: string, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`
/** Color that sits a little off its ink line, like a hand-printed page. */
export const inked = (p: Paint, d: string, fill: string, width = 2) => `<path d="${d}" fill="${fill}" transform="translate(2.5 2)"/><path d="${d}" fill="none" stroke="${p.line}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`
export const range = (n: number) => Array.from({ length: n }, (_, i) => i)

export const CLOUD = { w: 74, h: 40 }
export const cloud = (p: Paint) => svg(0, 0, 74, 40, inked(p, 'M17 36q-15 0 -15 -11q0 -12 13 -12q4 -12 19 -11q12 2 14 11q16 -2 16 11q0 12 -14 12z', p.cloud, 1.8))

const tree = (p: Paint, x: number, y: number, k: number) =>
  `<g transform="translate(${x} ${y}) scale(${k})">${inked(p, 'M-2.5 -26L-3.5 2M3 -26L3.5 2', 'none')}${inked(p, 'M-20 -44C-22 -64 -10 -75 1 -74C14 -74 22 -60 20 -43C19 -27 10 -19 -1 -19C-12 -19 -19 -29 -20 -44z', p.leaf)}<path d="M8 -30l6 -6M6 -38l10 -10M8 -48l8 -8" stroke="${p.line}" stroke-width="1.3" stroke-linecap="round"/></g>`
const flower = (p: Paint, x: number, y: number) =>
  `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map((a) => `<circle cy="-4" r="3" fill="${p.flower}" stroke="${p.line}" stroke-width="1" transform="rotate(${a})"/>`).join('')}<circle r="2.4" fill="#ffc93c"/></g>`

/** Skyline, hills, trees and the empty pool. The sky behind it is a plain gradient. */
export function park(p: Paint, { left: l, width: w, height: h }: Place): string {
  const r = l + w, towers = [90, 60, 110, 70, 95, 64, 104, 72, 120, 84, 58, 106, 76]
  const first = Math.floor(l / 44)
  const out = (r - 390) / 2 > 40 ? tree(p, -70, AT.far - 16, 1.2) + tree(p, 470, AT.far - 14, 1.2) : ''
  return svg(l, 0, w, h, `
  ${range(Math.ceil(w / 44) + 1).map((i) => { const n = first + i, t = towers[((n % 13) + 13) % 13]; return inked(p, `M${n * 44 - 2} ${AT.far - 30}V${AT.far - 40 - t}l34 ${n % 2 ? -3 : 2}V${AT.far - 30}`, p.city, 1.3) + `<path d="M${n * 44 + 6} ${AT.far - 26 - t}v7m9 -7v7m9 -7v7" stroke="${p.line}" stroke-width="1.2" stroke-linecap="round"/>` }).join('')}
  <path d="M${l} ${AT.far - 48}Q60 ${AT.far - 78} 170 ${AT.far - 62}T${r} ${AT.far - 60}V${AT.pool}H${l}z" fill="${p.hill}" stroke="${p.line}" stroke-width="1.8"/>
  ${tree(p, 18, AT.far - 30, 0.95)}${tree(p, 104, AT.far - 46, 0.72)}${tree(p, 334, AT.far - 40, 0.85)}${out}
  <path d="M${l} ${AT.far - 6}Q90 ${AT.far - 24} 210 ${AT.far - 12}T${r} ${AT.far - 14}V${AT.pool}H${l}z" fill="${p.hillMid}" stroke="${p.line}" stroke-width="1.8"/>
  <path d="M${l} ${AT.near - 34}Q80 ${AT.near - 58} 200 ${AT.near - 46}T${r} ${AT.near - 48}V${AT.pool + 2}H${l}z" fill="${p.hillNear}" stroke="${p.line}" stroke-width="1.8"/>
  ${flower(p, 130, AT.near - 22)}${flower(p, 12, AT.near + 36)}${flower(p, 250, AT.near - 28)}${flower(p, 330, AT.near + 38)}
  ${rect(l, AT.pool, w, 9, p.rim)}<path d="M${l} ${AT.pool}H${r}M${l} ${AT.pool + 9}H${r}" stroke="${p.line}" stroke-width="1.8"/>${rect(l, AT.pool + 9, w, h - AT.pool, p.tiles)}${range(6).map((i) => `<path d="M${l} ${AT.pool + 28 + i * 18}H${r}" stroke="${p.tileLine}" stroke-width="2"/>`).join('')}`)
}

/** Water still in the pipe: `flow` is how deep it is after each leak, from 0 to 1. */
export function pipeWater(p: Paint, { left: l, width: w }: Place, start: number, leaks: { x: number; flow: number }[]): string {
  const y = (flow: number) => BASE - AT.bore * 0.94 * Math.max(0, Math.min(1, flow)), last = leaks.at(-1)?.flow ?? start
  const half = Math.min(AT.drainBore, last * AT.bore * 1.3) / 2, end = AT.drain + half
  const steps = leaks.map((d, i) => { const before = y(i ? leaks[i - 1].flow : start), after = y(d.flow); return `L${d.x - 20} ${before}C${d.x} ${before} ${d.x - 2} ${after} ${d.x + 16} ${after}` }).join('')
  const bend = Math.min(20, BASE - y(last))
  return svg(l, 0, w, AT.pool, `<path d="M${l - 5} ${y(start)}${steps}L${end - bend} ${y(last)}Q${end} ${y(last)} ${end} ${y(last) + bend}V${BASE}H${l - 5}z" fill="${p.water}" stroke="${p.line}" stroke-width="1.6"/>`)
}

/** The clear pipe, drawn over the water, with a crack above everyone who drinks from it. */
export function glassPipe(p: Paint, { left, width, height }: Place, cracks: { x: number; width: number }[]): string {
  const l = left - 12, t = AT.pipe, b = BASE, x0 = AT.drain - AT.drainBore / 2, x1 = AT.drain + AT.drainBore / 2, foot = AT.pool - 14, v = AT.wall / 2
  const band = (x: number) => inked(p, `M${x - 7} ${t - 10}q0 -3 3 -3h8q3 0 3 3V${b + 10}q0 3 -3 3h-8q-3 0 -3 -3z`, p.band)
  const cuff = (y: number) => inked(p, `M${x0 - 10} ${y}H${x1 + 10}q3 0 3 3v8q0 3 -3 3H${x0 - 10}q-3 0 -3 -3v-8q0 -3 3 -3z`, p.band)
  const crack = ({ x, width: w }: { x: number; width: number }) => {
    const a = w / 2 + 2
    return `<path d="M${x - a - 2} ${b - 1}L${x - a + 2} ${b + 4}L${x - a - 1} ${b + 8}H${x + a + 1}L${x + a - 2} ${b + 4}L${x + a + 2} ${b - 1}z" fill="${p.water}"/>
    <path d="M${x - a - 1} ${b + 1}l-6 3 -3 -4 -7 5M${x + a + 1} ${b + 2}l5 3 4 -5 6 3M${x - a - 1} ${b}l-4 -8 4 -5 -3 -7M${x + a + 1} ${b}l5 -6 -2 -6" fill="none" stroke="${p.crack}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`
  }
  return svg(left, 0, width, height, `
  <path d="M${l} ${t - v}H${x1 - 26}Q${x1 + v} ${t - v} ${x1 + v} ${t + 30}V${foot}H${x0 - v}V${b + v}H${l}z" fill="${p.glass}" opacity=".22"/>
  <path d="M${l} ${t - v}H${x1 - 26}Q${x1 + v} ${t - v} ${x1 + v} ${t + 30}V${foot}M${x0 - v} ${foot}V${b + v}H${l}" fill="none" stroke="${p.line}" stroke-width="${AT.wall + 3.4}" stroke-linejoin="round"/><path d="M${l} ${t - v}H${x1 - 26}Q${x1 + v} ${t - v} ${x1 + v} ${t + 30}V${foot}M${x0 - v} ${foot}V${b + v}H${l}" fill="none" stroke="${p.pipe}" stroke-width="${AT.wall}" stroke-linejoin="round"/>
  <path d="M${l} ${t + 7}H${x1 - 30}" stroke="${p.pipe}" stroke-width="4" opacity=".6" stroke-linecap="round"/><path d="M${x0 + 5} ${b + 34}V${foot - 24}" stroke="${p.pipe}" stroke-width="3" opacity=".5" stroke-linecap="round"/>
  ${cracks.map(crack).join('')}${inked(p, `M231 ${t - 4}v-16h10v16z`, p.pipe)}${inked(p, `M210 ${t - 24}q0 -7 26 -7t26 7t-26 7t-26 -7zM236 ${t - 31}v14M218 ${t - 29}l36 10M254 ${t - 29}l-36 10`, 'none')}${inked(p, `M210 ${t - 24}q0 -7 26 -7t26 7t-26 7t-26 -7z`, p.band)}<path d="M224 ${t - 24}h24" stroke="${p.line}" stroke-width="2" stroke-linecap="round"/>${band(18)}${band(AT.drain - 34)}${cuff(b + 14)}${cuff(foot - 10)}`)
}

export type Mood = 'thirsty' | 'full' | 'over'
const INK = '#2b2928'
const LOOKS: Record<string, [body: string, dark: string]> = {
  housing: ['#b3a4f0', '#8f7edb'], groceries: ['#b5cc8e', '#8fab62'], utilities: ['#ffb48a', '#e58f60'], dining: ['#f2a3a6', '#d87c80'], loans: ['#dcb0e2', '#bb88c4'], rest: ['#f5d27f', '#d9b050'],
  shopping: ['#f0a386', '#d47f60'], transport: ['#a4bff0', '#7d9cd6'], services: ['#a2d2c4', '#79b0a0'], medical: ['#f3b7d0', '#d48fae'],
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
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${INK}" stroke-width="1.8"/><circle cx="${x * 0.86}" cy="${y - r * 0.34}" r="${r * 0.44}" fill="${INK}"/>`
}).join('')

/** Someone drinking, feet at 0, 0. The belly shows how much of its plan is used, when there is one. */
export function drinker(p: Paint, id: string, size: number, mood: Mood, used: number | null): string {
  const { w, h, mouth: m, mouthY: y, box } = shape(size), [c, d] = look(id), a = w / 2, r = Math.max(6, w * 0.115), ey = y + m * 0.75 + r * 0.9
  const bw = w * 0.3, bh = Math.min(h * 0.23, w * 0.26), by = -h * 0.26, level = by + bh - 2 * bh * Math.min(1, used ?? 0), hx = a + 12, hy = -h * 0.6
  const line = `stroke="${p.line}" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"`
  const lean = w * 0.03
  const body = `M${-a + lean} ${-h + a}C${-a + lean} ${-h + a * 0.3} ${-a * 0.5} ${-h} ${lean} ${-h}C${a * 0.6} ${-h - 1} ${a - lean} ${-h + a * 0.4} ${a - lean} ${-h + a}C${a - lean} ${-h * 0.5} ${a + 2} ${-h * 0.4} ${a} ${-w * 0.4}C${a} ${-w * 0.1} ${a * 0.6} 0 ${w * 0.1} 0H${-w * 0.12}C${-a * 0.7} 0 ${-a - 1} ${-w * 0.12} ${-a} ${-w * 0.42}C${-a - 1} ${-h * 0.42} ${-a + lean} ${-h * 0.5} ${-a + lean} ${-h + a}z`
  return svg(box.x, box.y, box.w, box.h, `
  <ellipse cy="11" rx="${w * 0.62}" ry="5" fill="${p.shadow}" opacity=".2"/>${mood === 'over' ? `<ellipse cy="12" rx="${w * 0.8}" ry="7" fill="${p.water}"/><ellipse cx="-8" cy="11" rx="${w * 0.3}" ry="2" fill="${p.shine}"/>` : ''}
  <path d="M${-w * 0.18} -3V10h-6M${w * 0.18} -3V10h6" ${line}/>
  <path d="${mood === 'over' ? `M${-a + 3} ${-h * 0.42}q-13 -16 -9 -30` : `M${-a + 3} ${-h * 0.42}q-13 6 -4 ${h * 0.2}`}" ${line}/>
  ${inked(p, body, c, 2.4)}
  <path d="${range(5).map((i) => `M${a - 5} ${-h * (0.16 + i * 0.055)}l${-5 - (i % 2) * 3} 5`).join('')}" stroke="${p.line}" stroke-width="1.3" stroke-linecap="round"/>
  <ellipse cy="${y}" rx="${m}" ry="${m * 0.6}" fill="#6d2a3a" stroke="${p.line}" stroke-width="2.2"/><path d="M${-m * 0.6} ${y + m * 0.38}Q0 ${y - m * 0.1} ${m * 0.6} ${y + m * 0.38}Q0 ${y + m * 0.78} ${-m * 0.6} ${y + m * 0.38}z" fill="#ff8f8f"/>
  ${used === null ? `<ellipse cy="${by}" rx="${bw}" ry="${bh}" fill="#fff" opacity=".35"/>` : `<clipPath id="belly-${id}"><ellipse cy="${by}" rx="${bw}" ry="${bh}"/></clipPath><ellipse cy="${by}" rx="${bw}" ry="${bh}" fill="#fff" opacity=".9"/><g clip-path="url(#belly-${id})"><path d="M${-bw} ${level}q${bw / 2} -4 ${bw} 0t${bw} 0V0H${-bw}z" fill="${p.water}"/></g><ellipse cy="${by}" rx="${bw}" ry="${bh}" fill="none" stroke="${p.line}" stroke-width="1.6"/>`}
  ${eyes(mood, ey, r)}${[-1, 1].map((s) => `<ellipse cx="${s * (r * 2 + 4)}" cy="${ey + r * 0.9}" rx="${r * 0.5}" ry="${r * 0.32}" fill="${d}" opacity=".55"/>`).join('')}
  ${id === 'housing' ? `<path d="M${-w * 0.2} ${ey + r * 1.9}q${w * 0.1} -9 ${w * 0.2} 0q${w * 0.1} -9 ${w * 0.2} 0q${-w * 0.06} 9 ${-w * 0.2} 3q${-w * 0.14} 6 ${-w * 0.2} -3z" fill="${p.line}"/>` : ''}
  ${PROPS[id] ? `<g transform="translate(${hx} ${hy})" stroke="${p.line}" stroke-width="1.6" stroke-linejoin="round">${PROPS[id]}</g>` : ''}<path d="M${a - 3} ${-h * 0.42}Q${hx} ${-h * 0.4} ${hx - 1} ${hy + 5}" ${line}/>`)
}

export const SWIMMER = { w: 80, h: 92, line: 54 }
/** You: floating after a good month, worried when more went out than came in, stranded when nothing is saved. */
export function swimmer(p: Paint, state: 'good' | 'worried' | 'dry'): string {
  const body = '#fff3df', limb = `stroke="${p.line}" stroke-width="2.6" fill="none" stroke-linecap="round"`
  if (state === 'dry') return svg(-40, -54, 80, 92, `<ellipse cy="13" rx="22" ry="4" fill="${p.shadow}" opacity=".2"/><path d="M-8 2V12h-5M8 2V12h5" ${limb}/><path d="M-19 -28A19 19 0 0 1 19 -28V-10Q19 4 6 4H-6Q-19 4 -19 -10z" fill="${body}" stroke="${p.line}" stroke-width="2.2"/>${eyes('thirsty', -28, 6)}<path d="M-6 -13q6 -6 12 0" stroke="${INK}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`)
  return svg(-40, -54, 80, 92, `<path d="M-17 -14Q-30 -22 -27 -33M17 -14q12 -2 15 -9" ${limb}/><path d="M-17 -30A17 17 0 0 1 17 -30V4H-17z" fill="${body}" stroke="${p.line}" stroke-width="2.2"/>
  ${state === 'worried' ? `${eyes('thirsty', -29, 5.6)}<path d="M-6 -17H6" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>` : `${rect(-15, -35, 13.5, 10, INK, 4.5)}${rect(1.5, -35, 13.5, 10, INK, 4.5)}<path d="M-3 -32H3" stroke="${INK}" stroke-width="2.5"/><path d="M-7 -20q7 8 14 0" stroke="${INK}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`}
  <path d="M-8 8Q-12 18 -6 28l-6 3M8 8Q13 17 9 27l6 3" ${limb}/><ellipse cy="1" rx="33" ry="10" fill="#f0926f" stroke="${p.line}" stroke-width="2.2"/>${[-24, -8, 8, 24].map((x) => `<ellipse cx="${x}" cy="${4 - Math.abs(x) / 12}" rx="5" ry="6" fill="#fff" opacity=".9"/>`).join('')}<path d="M-17 -5Q0 3 17 -5Q17 -9 0 -9T-17 -5z" fill="${body}"/>`)
}

/** One wave is this wide, so moving the water by it loops without a jump. */
export const WAVE = 66
export function waves(p: Paint, width: number, height: number): string {
  const n = Math.ceil(width / WAVE), top = `M0 7${`q${WAVE / 4} -8 ${WAVE / 2} 0t${WAVE / 2} 0`.repeat(n)}`
  return svg(0, 0, width, height, `<path d="${top}V${height}H0z" fill="${p.pool}"/><path d="${top}" fill="none" stroke="${p.shine}" stroke-width="5" transform="translate(0 3)"/><path d="${top}" fill="none" stroke="${p.line}" stroke-width="1.8"/>`)
}
