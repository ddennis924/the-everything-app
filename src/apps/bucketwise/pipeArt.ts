// The drawings for the pipe at the top of a month, as SVG text: scratchy ink over muddy washes of color.
// Nothing here moves by itself: Pipe.tsx moves whole drawings around, so iOS never has to redraw them.
import { picture } from './icons'
import { hatch, nib, oval, through, wobble } from './nib'

const day = {
  sky: '#e3cda4', skyLow: '#efdfbd', cloud: '#f3e6c8', city: '#c8ae82', hill: '#c6ab74', hillMid: '#bb9d66', hillNear: '#b3955f', leaf: '#7f8152', trunk: '#7a5b3e', shadow: '#1f1813',
  pipe: '#cdb588', glass: '#f7ecd2', band: '#a9553a', water: '#6d9da4', shine: '#d9e6da', pool: '#8ab3b1', deep: '#c0d8d3', rim: '#dcc79b', tiles: '#b9b89a', tileLine: '#8f9279',
  text: '#1f1813', over: '#7d1410', good: '#0b5227', line: '#1f1813', edge: '#3a2512', bone: '#f1e6cb', gum: '#54202a', tongue: '#b65f5b',
}
const night: typeof day = {
  sky: '#25222f', skyLow: '#3b3644', cloud: '#4d4858', city: '#2e2a37', hill: '#38392f', hillMid: '#31332b', hillNear: '#2a2d27', leaf: '#4a5139', trunk: '#4a3a30', shadow: '#08060a',
  pipe: '#7d6d52', glass: '#a99c80', band: '#8a4632', water: '#4c7f8b', shine: '#a9c6bf', pool: '#2b555e', deep: '#11242a', rim: '#6f6450', tiles: '#3b423d', tileLine: '#2c332f',
  text: '#f1e7d0', over: '#ff9f8c', good: '#9be3a4', line: '#0d0a0c', edge: '#050308', bone: '#e6d9bb', gum: '#3d161f', tongue: '#9a4d4a',
}
export type Paint = typeof day
export const paint = (dark: boolean): Paint => (dark ? night : day)

/** Where everything stands, in drawing units. The drawing is 390 wide, and wider screens see more park. */
export interface Place { left: number; width: number; height: number }
export const AT = {
  /** The inside of the pipe. */ pipe: 78, bore: 46, wall: 7,
  /** The upright end of the pipe. */ drain: 362, drainBore: 30,
  /** Where the back and the front row stand. */ far: 264, near: 444,
  /** The edge of the pool, its surface, and where the page begins. */ pool: 496, surface: 514, end: 624,
  /** The bottom of the savings amount. */ amount: 610,
}
/**
 * How much bigger than its units the drawing is, given the space between the two bars. Your savings always fit
 * above the bottom bar. Room to spare at the sides gets more park, not a giant drawing.
 */
export const sceneScale = (width: number, room: number) => Math.max(0.6, Math.min(width / 390, 1.25, room / AT.amount))
export const BASE = AT.pipe + AT.bore

export const svg = (x: number, y: number, w: number, h: number, inside: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}">${inside}</svg>`
export const range = (n: number) => Array.from({ length: n }, (_, i) => i)
/** A pen line. */
export const ink = (p: Paint, d: string, width = 2, shake = 1, opacity = 1) => `<path d="${nib(d, width, shake)}" fill="${p.line}"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`
/** A shape with its color slightly off the line, as if painted in a hurry. */
export const inked = (p: Paint, d: string, fill: string, width = 2, shake = 1) => `<path d="${wobble(d, shake)}" fill="${fill}" transform="translate(1.6 1.4)"/>${ink(p, d, width, shake)}`

export const CLOUD = { w: 78, h: 44 }
export const cloud = (p: Paint) => svg(0, 0, 78, 44, `<path d="${wobble('M14 36C2 38 0 26 10 23C8 12 24 6 30 14C38 4 54 8 54 19C66 14 76 24 69 33C64 40 26 37 14 36z')}" fill="${p.cloud}" opacity=".85"/>${ink(p, 'M14 36C2 38 0 26 10 23C8 12 24 6 30 14C38 4 54 8 54 19C66 14 76 24 69 33', 1.5, 1, 0.75)}${ink(p, 'M26 24C30 19 37 20 38 25M50 28C53 24 59 25 60 29M20 38h22M48 38h12', 1.1, 1, 0.6)}`)

const pine = (p: Paint, x: number, y: number, k: number) => `<g transform="translate(${x} ${y}) scale(${k})">${inked(p, 'M-3 -14L-4 3L4 3L3 -14z', p.trunk, 1.8)}${inked(p, 'M0 -86L9 -66L5 -67L16 -46L9 -48L22 -24L13 -27L19 -12L6 -16L0 -11L-7 -16L-19 -11L-13 -27L-23 -23L-9 -48L-16 -45L-5 -67L-9 -65z', p.leaf, 2.2)}${ink(p, `M2 -70l5 6M3 -54l8 8M4 -36l11 9M6 -27l8 7${hatch(12, -44, 6, 26, 6)}`, 1.2)}</g>`
const bare = (p: Paint, x: number, y: number, k: number) => `<g transform="translate(${x} ${y}) scale(${k})">${ink(p, 'M-4 3C-1 -14 -4 -26 1 -40C4 -52 1 -60 5 -74M4 3C4 -12 2 -22 5 -36', 3.4)}${ink(p, 'M0 -32C-10 -40 -10 -50 -20 -54M-9 -44C-14 -42 -18 -44 -24 -41M3 -42C12 -48 12 -58 22 -62M12 -52C16 -50 20 -52 25 -49M3 -58C-3 -64 -4 -72 -9 -78', 2.2)}</g>`
const tuft = (p: Paint, x: number, y: number, k = 1) => ink(p, `M${x} ${y}q${-3 * k} ${-6 * k} ${-8 * k} ${-9 * k}M${x + 2} ${y}q${-1 * k} ${-9 * k} ${1 * k} ${-15 * k}M${x + 4} ${y}q${2 * k} ${-7 * k} ${8 * k} ${-11 * k}`, 1.8)

/** Crooked houses, scraggly trees and the empty pool. The sky behind it is a plain gradient. */
export function park(p: Paint, { left: l, width: w, height: h }: Place): string {
  const r = l + w, tall = [92, 62, 112, 74, 98, 66, 106, 78, 118, 86, 60, 104, 80]
  const first = Math.floor(l / 46)
  const houses = range(Math.ceil(w / 46) + 1).map((i) => {
    const n = first + i, k = ((n % 13) + 13) % 13, x = n * 46 - 3, top = AT.far - 36 - tall[k], lean = [3, -4, 1, -2, 4][k % 5], base = AT.far - 24
    const roof = k % 3 === 0 ? `M${x + lean - 3} ${top + 4}L${x + 17 + lean} ${top - 17}L${x + 39 + lean} ${top + 3}z` : ''
    return inked(p, `M${x} ${base}L${x + lean} ${top}L${x + 36 + lean} ${top + (k % 2 ? 4 : -3)}L${x + 37} ${base}z`, p.city, 1.6, 1.4) + (roof && inked(p, roof, p.trunk, 1.7)) + (k % 4 === 1 ? inked(p, `M${x + 23 + lean} ${top + 2}v-15h7v15z`, p.city, 1.5) : '') +
      ink(p, `M${x + 7} ${top + 14}h6v9h-6zM${x + 21} ${top + 15}h6v9h-6zM${x + 8} ${top + 36}h6v9h-6zM${x + 22} ${top + 36}h5v9h-5z${hatch(x + 36, top + 8, 7, tall[k] - 26, 6)}`, 1.1, 1, 0.8)
  }).join('')
  const out = (r - 390) / 2 > 40 ? pine(p, -70, AT.far - 16, 1.2) + bare(p, 470, AT.far - 14, 1.2) : ''
  const scratches = range(Math.round(w / 7)).map((i) => `M${l + ((i * 137) % w)} ${8 + ((i * 89) % (AT.far - 90))}l${4 + (i % 5) * 3} ${(i % 3) - 1}`).join('')
  const ground = (y: number, a: number, b: number, fill: string) => { const d = `M${l - 8} ${y}Q${l + w * 0.24} ${y - a} ${l + w * 0.53} ${y - b}T${r + 8} ${y - b}`; return `<path d="${wobble(`${d}V${AT.pool + 4}H${l - 8}z`)}" fill="${fill}"/>${ink(p, d, 2)}` }
  const dirt = range(Math.round(w / 9)).map((i) => `M${l + ((i * 151) % w)} ${AT.far + 4 + ((i * 67) % 196)}l${5 + (i % 4) * 3} ${(i % 3) - 1}`).join('')
  return svg(l, 0, w, h, `${ink(p, scratches, 1, 1, 0.28)}${houses}
  ${ground(AT.far - 48, 30, 14, p.hill)}${pine(p, 18, AT.far - 26, 0.95)}${bare(p, 100, AT.far - 42, 0.85)}${pine(p, 336, AT.far - 34, 0.8)}${out}
  ${ground(AT.far - 6, 18, 6, p.hillMid)}${ground(AT.near - 34, 24, 12, p.hillNear)}${ink(p, dirt, 1.1, 1, 0.4)}
  ${tuft(p, 128, AT.near - 20)}${tuft(p, 10, AT.near + 40)}${tuft(p, 240, AT.near - 26, 0.8)}${tuft(p, 330, AT.near + 42, 0.9)}${tuft(p, 196, AT.far + 4, 0.7)}
  <rect x="${l}" y="${AT.pool}" width="${w}" height="9" fill="${p.rim}"/><rect x="${l}" y="${AT.pool + 9}" width="${w}" height="${h - AT.pool}" fill="${p.tiles}"/>
  ${ink(p, `M${l - 5} ${AT.pool}H${r + 5}M${l - 5} ${AT.pool + 9}H${r + 5}${range(Math.ceil(w / 37)).map((i) => `M${l + i * 37 + 15} ${AT.pool}l${(i % 3) - 1} 9`).join('')}`, 1.9)}
  <path d="${nib(range(6).map((i) => `M${l} ${AT.pool + 28 + i * 18}H${r}`).join(''), 1.6)}" fill="${p.tileLine}"/>`)
}

/** Water still in the pipe: `flow` is how deep it is after each leak, from 0 to 1. */
export function pipeWater(p: Paint, { left: l, width: w }: Place, start: number, leaks: { x: number; flow: number }[]): string {
  const y = (flow: number) => BASE - AT.bore * 0.94 * Math.max(0, Math.min(1, flow)), last = leaks.at(-1)?.flow ?? start
  const half = Math.min(AT.drainBore, last * AT.bore * 1.3) / 2, end = AT.drain + half
  const steps = leaks.map((d, i) => { const before = y(i ? leaks[i - 1].flow : start), after = y(d.flow); return `L${d.x - 20} ${before}C${d.x} ${before} ${d.x - 2} ${after} ${d.x + 16} ${after}` }).join('')
  const bend = Math.min(20, BASE - y(last)), top = `M${l - 5} ${y(start)}${steps}L${end - bend} ${y(last)}Q${end} ${y(last)} ${end} ${y(last) + bend}`
  return svg(l, 0, w, AT.pool, `<path d="${top}V${BASE}H${l - 5}z" fill="${p.water}"/>${ink(p, top, 1.6, 0.8)}`)
}

/** The old pipe with its long window, drawn over the water, with a crack above everyone who drinks from it. */
export function glassPipe(p: Paint, { left, width, height }: Place, cracks: { x: number; width: number }[]): string {
  const l = left - 12, t = AT.pipe, b = BASE, x0 = AT.drain - AT.drainBore / 2, x1 = AT.drain + AT.drainBore / 2, foot = AT.pool - 14, w = AT.wall
  const band = (x: number) => inked(p, `M${x - 8} ${t - 13}L${x + 7} ${t - 14}L${x + 8} ${b + 13}L${x - 7} ${b + 14}z`, p.band, 2.2) + ink(p, `${hatch(x + 7, t - 6, 7, AT.bore + 12, 5)}`, 1.1)
  const cuff = (y: number) => inked(p, `M${x0 - 13} ${y}L${x1 + 12} ${y + 1}L${x1 + 13} ${y + 14}L${x0 - 12} ${y + 13}z`, p.band, 2.2) + ink(p, range(8).map((i) => `M${x0 + i * 7 - 6} ${y + 7}l-5 6`).join(''), 1.1)
  const crack = ({ x, width: cw }: { x: number; width: number }) => {
    const a = cw / 2 + 2
    return `<path d="M${x - a - 2} ${b - 1}L${x - a + 2} ${b + 4}L${x - a - 1} ${b + 9}H${x + a + 1}L${x + a - 2} ${b + 4}L${x + a + 2} ${b - 1}z" fill="${p.water}"/>${ink(p, `M${x - a - 1} ${b + 1}l-6 3l-3 -4l-7 5M${x + a + 1} ${b + 2}l5 3l4 -5l6 3M${x - a - 1} ${b}l-4 -8l4 -5l-3 -7M${x + a + 1} ${b}l5 -6l-2 -6M${x - a - 2} ${b - 1}l4 5l-3 5M${x + a + 2} ${b - 1}l-4 5l3 5`, 2, 0.6)}`
  }
  const wall = (inner: string, outer: string) => `<path d="${wobble(`${outer}${inner}`)}" fill="${p.pipe}"/>`
  const top = wall('', `M${l} ${t - w}H${x1 - 22}Q${x1 + w} ${t - w} ${x1 + w} ${t + 30}V${foot}H${x1}V${t + 26}Q${x1} ${t} ${x1 - 24} ${t}H${l}z`), under = wall('', `M${l} ${b}H${x0}V${foot}H${x0 - w}V${b + w}H${l}z`)
  const lines = `M${l} ${t - w}H${x1 - 22}Q${x1 + w} ${t - w} ${x1 + w} ${t + 30}V${foot}M${l} ${t}H${x1 - 24}Q${x1} ${t} ${x1} ${t + 26}V${foot}M${l} ${b}H${x0}V${foot}M${l} ${b + w}H${x0 - w}V${foot}`
  const rivets = range(Math.ceil((x1 - 60 - left) / 31)).map((i) => oval(left + 34 + i * 31, t - w / 2, 1.4, 1.4)).join('')
  return svg(left, 0, width, height, `<path d="M${l} ${t}H${x1 - 24}Q${x1} ${t} ${x1} ${t + 26}V${foot}H${x0}V${b}H${l}z" fill="${p.glass}" opacity=".2"/>${top}${under}${ink(p, lines, 2.1)}<path d="${wobble(rivets, 0.3)}" fill="${p.line}"/>
  ${ink(p, `M${left + 40} ${t + 8}h50M${left + 98} ${t + 7}h14M${left + 150} ${t + 7}h70M${x0 + 6} ${b + 60}v60M${x0 + 7} ${b + 130}v18`, 1.3, 1, 0.5)}
  ${inked(p, `M230 ${t - w}l2 -15h9l1 15z`, p.pipe)}${inked(p, oval(236, t - 27, 27, 7), p.band, 2.6)}${inked(p, oval(236, t - 27, 17, 3.4), p.sky, 1.8)}${ink(p, `M218 ${t - 30}L255 ${t - 24}M254 ${t - 30}L218 ${t - 24}`, 2.2)}
  ${cracks.map(crack).join('')}${band(18)}${band(AT.drain - 34)}${cuff(b + 14)}${cuff(foot - 10)}`)
}

export type Mood = 'thirsty' | 'full' | 'over'
/** Every character there is, by its color. */
export const LOOKS: Record<string, string> = {
  housing: '#8b7690', groceries: '#8e935c', utilities: '#c08a50', dining: '#b56a62', loans: '#7f979b', balloon: '#cdaa5a', shopping: '#a9745a', transport: '#6f86a0', services: '#7e9a83', medical: '#c79a9a',
  home: '#a08a62', personal: '#a77f97', fun: '#c9774a', travel: '#6fa09c', giving: '#9aa56e', fees: '#8f8b80', cash: '#6f8f66', other: '#b7a98a',
}

/** What each one holds, which is how you would ask for it. */
export const HOLDING: Record<string, string> = {
  housing: 'Cane', groceries: 'Carrot', utilities: 'Light bulb', dining: 'Burger', loans: 'Bill', balloon: 'Balloon', shopping: 'Shopping bag', transport: 'Car', services: 'Wrench', medical: 'Red cross',
  home: 'Hammer', personal: 'Scissors', fun: 'Ticket', travel: 'Plane', giving: 'Gift', fees: 'Bank', cash: 'Banknote', other: 'Question mark',
}
/** A character for a new group: one that suits what goes in it, and that no other group has. */
export const freeLook = (holds: string[], groups: { look: string }[]) => {
  const free = Object.keys(LOOKS).filter((l) => !groups.some((g) => g.look === l))
  return holds.find((kind) => free.includes(kind)) ?? free[0] ?? 'housing'
}

/** What some of them hold, drawn around the hand. */
const prop = (p: Paint, id: string): string => ({
  housing: ink(p, 'M1 -24L-2 26', 3.4) + inked(p, oval(1, -26, 5, 5), '#d2ab4e'),
  groceries: inked(p, 'M-9 -9C-5 -15 5 -14 7 -8L0 19z', '#c8743a') + ink(p, 'M-6 -3l6 2M3 4l-5 1M-1 -12C-8 -18 -9 -24 -12 -27M0 -12C0 -20 2 -24 0 -30M2 -12C7 -17 9 -22 13 -23', 1.7),
  dining: inked(p, 'M-14 -4C-12 -17 12 -18 14 -4z', '#c99350') + inked(p, 'M-15 -3L15 -4L13 2L-13 3z', '#6a3d2c') + inked(p, 'M-14 3L14 2C13 9 -12 10 -14 3z', '#c99350'),
  utilities: inked(p, 'M-5 1C-6 -5 -12 -8 -11 -17C-10 -29 10 -29 11 -17C12 -8 6 -5 5 1z', '#ecd98c') + inked(p, 'M-5 1h10l-1 9h-8z', '#8b8676') + ink(p, 'M-4 -14l4 6l4 -7M0 -8v8M-18 -24l-5 -4M18 -24l5 -4M0 -34v-6', 1.5),
  loans: inked(p, 'M-11 -20L10 -23L12 7L-9 10z', p.bone) + ink(p, 'M-6 -14l12 -2M-6 -8l13 -1M-5 -2l12 -1M-5 4l6 -1', 1.4),
  shopping: inked(p, 'M-12 0L12 -1L14 23L-13 24z', '#8d5d49') + ink(p, 'M-6 0C-7 -12 6 -13 6 -1', 1.8),
  balloon: ink(p, 'M0 0C6 -10 -2 -18 3 -29', 1.3) + inked(p, 'M4 -29C-9 -34 -13 -57 2 -60C17 -61 18 -38 4 -29z', '#a8433a') + ink(p, 'M-3 -49C-2 -54 1 -56 4 -56', 1.4),
} as Record<string, string>)[id] ?? picture(p, id)

/** How big a character's drawing is, and where its mouth is. `size` runs from 0 to 1. */
export function shape(size: number) {
  const w = 42 + 60 * size, h = w * 0.92 + 48, mouth = w * 0.27 + 5
  return { w, h, mouth, mouthY: -h + mouth * 0.5, box: { x: -w / 2 - 34, y: -h - 34, w: w + 68, h: h + 54 } }
}

const tired = (p: Paint, mood: Mood, x: number, y: number, r: number, side: number) => {
  if (mood === 'full') return ink(p, `M${x - r} ${y + 1}C${x - r * 0.4} ${y + r * 0.9} ${x + r * 0.5} ${y + r * 0.9} ${x + r} ${y}M${x - r * 0.8} ${y + r * 1.1}C${x} ${y + r * 1.7} ${x + r * 0.5} ${y + r * 1.5} ${x + r * 0.8} ${y + r}`, 2.2, 0.5)
  if (mood === 'over') return ink(p, `M${x + side * r} ${y - r * 0.8}L${x - side * r * 0.7} ${y}L${x + side * r} ${y + r * 0.8}M${x + side * r * 1.5} ${y - r}l${side * 4} -3M${x + side * r * 1.6} ${y}h${side * 5}`, 2.6, 0.5)
  return `${inked(p, oval(x, y, r, r * 1.06), p.bone, 2, 0.6)}<circle cx="${x - side * r * 0.16}" cy="${y - r * 0.42}" r="${Math.max(1.8, r * 0.26)}" fill="${p.line}"/>
  ${ink(p, `M${x - r * 0.9} ${y + r * 1.25}C${x - r * 0.2} ${y + r * 1.85} ${x + r * 0.5} ${y + r * 1.75} ${x + r} ${y + r * 1.1}M${x - r * 0.5} ${y + r * 1.75}C${x} ${y + r * 2.1} ${x + r * 0.4} ${y + r * 2} ${x + r * 0.7} ${y + r * 1.7}`, 1.2, 0.5)}`
}

/** Someone drinking, feet at 0, 0. The more they get, the fatter they are. The patch on the belly shows how much of its plan is used. */
export function drinker(p: Paint, id: string, size: number, mood: Mood, used: number | null, /** For a second drawing of the same one on a screen. */ copy = ''): string {
  const { w, h, mouth: m, mouthY: y, box } = shape(size), c = LOOKS[id] ?? LOOKS.other, fat = Math.max(0, (size - 0.3) / 0.7)
  const belly = w * (0.34 + 0.17 * fat), neck = w * (0.2 + 0.2 * fat), rim = m * 0.5, odd = id.length % 2 ? 1 : -1
  const body = through([[-m, y], [-m * 0.8, y + rim * 1.5], [-neck * 1.05, -h * 0.56], [-belly * 0.94, -h * 0.36], [-belly, -h * 0.18], [-belly * 0.6, -2], [0, 1], [belly * 0.62, -3], [belly * 1.02, -h * 0.17], [belly * 0.93, -h * 0.37], [neck, -h * 0.57], [m * 0.82, y + rim * 1.5], [m, y], [0, y - rim * 0.8]])
  const r1 = w * 0.095 + 2.2, r2 = r1 * 1.28, ex = r1 + 1.5, ey = y + rim + r2 * 0.95
  const nose = through([[-1.5, ey - 1], [2.5, ey - 1], [4 + w * 0.05, ey + r2 * 1.5], [3 + w * 0.04, ey + r2 * 2.5], [-w * 0.03 - 2, ey + r2 * 2.45], [-w * 0.05 - 2.5, ey + r2 * 1.7]])
  const px = belly * 0.6, ph = h * 0.115 + 1, py = -h * 0.175, level = py + ph - 2 * ph * Math.min(1, used ?? 0), patch = oval(0, py, px, ph)
  const hx = belly + 15, hy = -h * 0.5, leg = belly * 0.42
  const teeth = [[-0.62, 5, 6], [-0.28, 6, 8], [0.34, 5, 6], [0.66, 6, 8]].map(([at, tw, th]) => { const x = at * m, ty = y + rim * Math.sqrt(1 - at * at) - 1; return `M${x - tw / 2} ${ty}l1 ${-th}l${tw - 2} 1l1 ${th - 1}z` }).join('')
  const hair = id === 'utilities' ? range(7).map((i) => `M${-m + i * m * 0.33} ${y - 2}l${(i - 3) * 3} ${-17 - (i % 2) * 6}`).join('') // Electrified.
    : id === 'housing' ? `M${-m - 1} ${y + 5}C${-m - 8} ${y + 2} ${-m - 9} ${y - 6} ${-m - 5} ${y - 9}M${m + 1} ${y + 5}C${m + 8} ${y + 2} ${m + 9} ${y - 6} ${m + 5} ${y - 9}M${-m} ${y + 9}l-9 1M${m} ${y + 9}l9 1`
    : `M${-m} ${y + 2}l-9 -8M${-m + 1} ${y - 1}l-6 -12M${-m + 4} ${y - 4}l-2 -13M${m} ${y + 2}l8 -7M${m - 2} ${y - 2}l6 -12M${m - 5} ${y - 4}l1 -10`
  return svg(box.x, box.y, box.w, box.h, `
  <ellipse cy="11" rx="${belly * 1.25}" ry="5" fill="${p.shadow}" opacity=".28"/>${ink(p, `M${-belly * 1.2} 12h${belly * 0.9}M${-belly * 0.4} 15h${belly * 1.3}M${belly * 0.3} 11h${belly * 0.9}`, 1.2, 1, 0.6)}
  ${mood === 'over' ? inked(p, through([[-belly * 1.5, 11], [-belly * 0.6, 5], [belly * 0.5, 7], [belly * 1.6, 10], [belly * 0.8, 17], [-belly * 0.7, 17]]), p.water, 1.7) : ''}
  ${ink(p, `M${-leg} -5C${-leg - 3} 0 ${-leg + 2} 3 ${-leg} 8M${leg} -5C${leg + 3} 0 ${leg - 2} 3 ${leg} 8`, 3.2)}${inked(p, `M${-leg + 3} 7C${-leg - 2} 4 ${-leg - 13} 7 ${-leg - 13} 12L${-leg + 3} 12z`, p.trunk)}${inked(p, `M${leg - 3} 7C${leg + 2} 4 ${leg + 13} 7 ${leg + 13} 12L${leg - 3} 12z`, p.trunk)}
  ${ink(p, hair, 2, 1)}${ink(p, mood === 'over' ? `M${-belly * 0.85} ${-h * 0.42}L${-belly - 14} ${-h * 0.5}L${-belly - 9} ${-h * 0.74}M${-belly - 9} ${-h * 0.74}l-6 -6M${-belly - 9} ${-h * 0.74}l0 -8M${-belly - 9} ${-h * 0.74}l6 -5` : `M${-belly * 0.85} ${-h * 0.42}L${-belly - 11} ${-h * 0.29}L${-belly - 3} ${-h * 0.13}M${-belly - 3} ${-h * 0.13}l-4 5M${-belly - 3} ${-h * 0.13}l1 6M${-belly - 3} ${-h * 0.13}l5 4`, 3)}
  ${inked(p, body, c, 2.8)}<clipPath id="skin-${id}${copy}"><path d="${wobble(body)}"/></clipPath><g clip-path="url(#skin-${id}${copy})"><path d="M${belly * 0.35} ${-h}C${belly * 0.1} ${-h * 0.6} ${belly * 0.75} ${-h * 0.4} ${belly * 0.45} 4H${belly + 8}V${-h}z" fill="${p.line}" opacity=".16"/>
  ${ink(p, hatch(belly + 2, -h * 0.42, 12 + 7 * fat, h * 0.38, 4.5) + hatch(neck + 4, -h * 0.72, 8, h * 0.24, 4.5) + hatch(-belly * 0.55, -h * 0.13, 8, h * 0.1, 4), 1.2, 1, 0.85)}</g>
  ${fat < 0.35 ? ink(p, `M${-neck * 0.8} ${-h * 0.42}c4 3 9 3 12 1M${-neck * 0.9} ${-h * 0.36}c4 3 9 3 12 1M${neck * 0.8} ${-h * 0.42}c-3 3 -6 3 -8 1`, 1.4) : ''}
  ${inked(p, oval(0, y, m, rim), p.gum, 2.8)}<path d="${wobble(through([[-m * 0.55, y + rim * 0.55], [0, y - rim * 0.05], [m * 0.55, y + rim * 0.55], [0, y + rim * 0.86]]))}" fill="${p.tongue}"/>${inked(p, teeth, p.bone, 1.4, 0.4)}
  ${tired(p, mood, -ex, ey, odd > 0 ? r1 : r2 * 0.94, -1)}${tired(p, mood, ex + 1, ey - 1, odd > 0 ? r2 : r1, 1)}${inked(p, nose, c, 2.1, 0.7)}${ink(p, hatch(4 + w * 0.045, ey + r2 * 1.5, 5, r2, 3), 1.1, 0.5)}
  ${id === 'housing' ? `<path d="${wobble(through([[0, ey + r2 * 2.5], [w * 0.13, ey + r2 * 2.35], [w * 0.27, ey + r2 * 3], [w * 0.31, ey + r2 * 2.6], [w * 0.2, ey + r2 * 3.7], [0, ey + r2 * 3.1], [-w * 0.2, ey + r2 * 3.7], [-w * 0.31, ey + r2 * 2.6], [-w * 0.27, ey + r2 * 3], [-w * 0.13, ey + r2 * 2.35]]))}" fill="${p.line}"/>` : ''}
  ${used === null ? ink(p, `M-1 ${py - ph * 0.7}l1 3M0 ${py}l1 3M-1 ${py + ph * 0.7}l1 3`, 2.4) : `<clipPath id="patch-${id}${copy}"><path d="${wobble(patch)}"/></clipPath><path d="${wobble(patch)}" fill="${p.bone}"/><path clip-path="url(#patch-${id}${copy})" d="M${-px - 2} ${level}q${px / 2} -4 ${px + 2} 0t${px + 2} 0V6H${-px - 2}z" fill="${p.water}"/>${ink(p, patch, 1.8)}${ink(p, range(10).map((i) => { const a = (i / 10) * Math.PI * 2, x = Math.cos(a) * px, q = py + Math.sin(a) * ph; return `M${x - Math.cos(a) * 3} ${q - Math.sin(a) * 3}L${x + Math.cos(a) * 3} ${q + Math.sin(a) * 3}` }).join(''), 1.3, 0.4)}`}
  <g transform="translate(${hx} ${hy})">${prop(p, id)}</g>${ink(p, `M${belly * 0.86} ${-h * 0.4}L${hx - 1} ${-h * 0.33}L${hx - 1} ${hy + 3}M${hx - 1} ${hy + 3}l-5 -3M${hx - 1} ${hy + 3}l5 -4M${hx - 4} ${hy + 5}l8 -1`, 3)}`)
}

/** A small picture of a character with what it holds, for lists and buttons. */
export const PORTRAIT = { w: 84, h: 122 }
export const portrait = (p: Paint, id: string) => drinker(p, id, 0.12, 'thirsty', null, '-small').replace(/viewBox="[^"]*"/, `viewBox="-34 -112 ${PORTRAIT.w} ${PORTRAIT.h}"`)

/** Small enough to float between two amounts without touching either. */
export const SWIMMER = { w: 66, h: 72, line: 43.5 }
/** You: floating after a good month, worried when more went out than came in, stranded when nothing is saved. */
export function swimmer(p: Paint, state: 'good' | 'worried' | 'dry'): string {
  const skin = '#d9b98f', head = through([[-13, -34], [-12, -46], [0, -52], [12, -46], [13, -33], [10, -20], [3, -13], [-5, -14], [-11, -22]])
  const nose = through([[-1, -36], [2, -36], [8, -27], [5, -23], [-1, -24]])
  const hair = ink(p, 'M-3 -51C-6 -57 -3 -59 -7 -62M1 -52C1 -57 5 -58 4 -63M5 -50C8 -54 11 -54 12 -58', 1.7)
  const face = state === 'good'
    ? `${inked(p, 'M-13 -38L-1 -38L-3 -30L-11 -30z', p.line, 1.5, 0.4)}${inked(p, 'M2 -38L14 -39L12 -31L4 -30z', p.line, 1.5, 0.4)}${ink(p, 'M-2 -37h5', 2)}${inked(p, nose, skin, 1.7, 0.6)}${ink(p, 'M-8 -21C-3 -14 5 -15 9 -20M9 -20l2 -3', 1.9)}`
    : `${tired(p, 'thirsty', -6, -36, 4.8, -1)}${tired(p, 'thirsty', 7, -37, 5.8, 1)}${inked(p, nose, skin, 1.7, 0.6)}${ink(p, state === 'dry' ? 'M-6 -17C-2 -21 3 -21 6 -17' : 'M-6 -18L6 -19', 1.9)}`
  const torso = 'M-7 -16C-10 -8 -9 -2 -10 6L10 6C9 -2 10 -8 7 -16z'
  if (state === 'dry') return svg(-44, -58, 88, 96, `<ellipse cy="28" rx="20" ry="4" fill="${p.shadow}" opacity=".25"/>${ink(p, 'M-6 6L-8 16L-5 26l-7 1M6 6L9 16L6 26l7 1M-9 -10L-19 0L-15 12M9 -10L19 0L15 12', 3)}${inked(p, torso, skin)}${ink(p, 'M-5 -6c3 2 7 2 10 0M-5 -1c3 2 7 2 10 0', 1.3)}${inked(p, head, skin, 2.3)}${hair}${face}`)
  return svg(-44, -58, 88, 96, `${ink(p, 'M-6 6C-10 14 -3 20 -8 29l-6 3M6 6C11 14 5 20 9 28l6 4', 2.8)}${ink(p, 'M-9 -9L-25 -14L-29 -29M-29 -29l-5 -4M-29 -29l0 -7M-29 -29l5 -4M9 -9L23 -8L30 -17M30 -17l4 -4M30 -17l5 1', 2.8)}${inked(p, torso, skin)}${ink(p, 'M-4 -9c3 2 6 2 9 0', 1.3)}${inked(p, head, skin, 2.3)}${hair}${face}
  <path fill-rule="evenodd" d="${wobble(oval(0, 2, 32, 9.5))}" fill="${p.band}"/><path d="${wobble('M-29 -2L-19 -5L-17 9L-27 7zM-8 5L4 5L5 12L-7 12zM18 -5L28 -2L27 6L17 9z')}" fill="${p.bone}"/>${ink(p, oval(0, 2, 32, 9.5), 2.4)}${ink(p, 'M-14 -1C-6 3 6 3 14 -1', 2)}`)
}

/** One wave is this wide, so moving the water by it loops without a jump. */
export const WAVE = 66
export function waves(p: Paint, width: number, height: number): string {
  // The pen may not wander here, or the loop would show.
  const n = Math.ceil(width / WAVE), top = `M0 7${`q${WAVE / 4} -8 ${WAVE / 2} 0t${WAVE / 2} 0`.repeat(n)}`
  const under = range(n).map((i) => `M${i * WAVE + 8} 18q8 -4 15 0M${i * WAVE + 40} 22q6 -3 11 0`).join('')
  return svg(0, 0, width, height, `<path d="${top}V${height}H0z" fill="${p.pool}"/><path d="${top}" fill="none" stroke="${p.shine}" stroke-width="4" transform="translate(0 4)" opacity=".8"/><path d="${top}" fill="none" stroke="${p.line}" stroke-width="2.2"/><path d="${under}" fill="none" stroke="${p.line}" stroke-width="1.3" stroke-linecap="round" opacity=".6"/>`)
}
