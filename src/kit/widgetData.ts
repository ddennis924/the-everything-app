import type { App } from './app'
import { SIZES, type Drawing, type Frame, type Paint, type Piece, type Size, type Widget, type Widgets } from './widgets'

// Everything about widgets that needs no phone: checking a drawing, and working out what iOS gets in advance.

/** What iOS keeps for one widget: a drawing for each size. */
export type Looks = Partial<Record<Size, Drawing>>
/** One that is ready. `id` is what iOS remembers when you choose it, so it never changes. */
export interface Ready { id: string; app: string; name: string; /** Opens when it is tapped. */ link: string; at: { time: number; looks: Looks }[] }
/** What iOS shows from one moment on, by the widget's id. */
export interface Moment { time: number; all: Record<string, { link: string; looks: Looks }> }

/** How far ahead iOS gets its drawings. When you don't open the app for longer, the last one stays. */
const DAYS = 7
const LARGEST = 400_000

const COLOR = /^#([\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/i
const WEIGHTS = ['regular', 'medium', 'semibold', 'bold', 'heavy'], FONTS = ['rounded', 'serif', 'monospaced'], ALIGN = ['start', 'center', 'end']
const wrong = (what: string): never => { throw new Error(`A widget can't be drawn: ${what}.`) }
const given = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined))

/** Takes only what a drawing may have, and says what is wrong with the rest. An unfinished app can hand over anything. */
export function clean(d: Drawing): Drawing {
  let left = 300
  const num = (v: unknown, what: string, min: number, max: number) => (v === undefined ? undefined : typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : wrong(`${what} is not a number`))
  const one = <T extends string>(v: T | undefined, of: string[], what: string) => (v === undefined || of.includes(v) ? v : wrong(`${what} can't be ${String(v)}`))
  // iOS reads eight digits with the see-through part first.
  const code = (v: unknown) => { const c = typeof v === 'string' && COLOR.test(v) ? v : wrong(`${String(v)} is not a color like #e0523f`); return c.length === 9 ? `#${c.slice(7)}${c.slice(1, 7)}` : c }
  const paint = (v: Paint): Paint => (Array.isArray(v) ? [code(v[0]), code(v[1])] : code(v))
  const color = (v: Paint | undefined) => (v === undefined ? undefined : paint(v))
  const side = (v: unknown, what: string) => (v === 'full' ? v : num(v, what, 0, 500))
  const text = (v: unknown, most: number) => String(v).slice(0, most)
  const piece = (p: Piece, deep: number): Piece => {
    if (typeof p !== 'object' || p === null) return wrong('a piece is missing')
    if (--left < 0) return wrong('it has more than 300 pieces')
    if (deep > 12) return wrong('its pieces are too deep inside each other')
    const inside = (list: Piece[]) => (Array.isArray(list) ? list.map((x) => piece(x, deep + 1)) : wrong('a list of pieces is missing'))
    const place = { at: p.at && [num(p.at[0], 'at', -500, 500), num(p.at[1], 'at', -500, 500)], w: side(p.w, 'w'), h: side(p.h, 'h'), pad: num(p.pad, 'pad', 0, 200), fill: color(p.fill), round: num(p.round, 'round', 0, 250), see: num(p.see, 'see', 0, 1) }
    const own = 'text' in p ? { text: text(p.text, 500), size: num(p.size, 'size', 4, 200), weight: one(p.weight, WEIGHTS, 'weight'), font: one(p.font, FONTS, 'font'), color: color(p.color), lines: num(p.lines, 'lines', 1, 20) }
      : 'symbol' in p ? { symbol: text(p.symbol, 80), size: num(p.size, 'size', 4, 200), color: color(p.color) }
      : 'shape' in p ? { shape: one(p.shape, ['circle', 'box'], 'shape'), color: paint(p.color), line: num(p.line, 'line', 0.5, 100) }
      : 'picture' in p ? { picture: !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(p.picture) ? wrong('a picture has to be a PNG or JPEG as data:image/png;base64,…') : p.picture.length > LARGEST * 4 / 3 ? wrong('a picture is over 400 KB') : p.picture }
      : 'row' in p ? { row: inside(p.row), gap: num(p.gap, 'gap', 0, 200), align: one(p.align, ALIGN, 'align') }
      : 'column' in p ? { column: inside(p.column), gap: num(p.gap, 'gap', 0, 200), align: one(p.align, ALIGN, 'align') }
      : 'layers' in p ? { layers: inside(p.layers) }
      : 'space' in p ? { space: true } : wrong('a piece has none of the things it can be')
    return given({ ...own, ...place }) as unknown as Piece
  }
  if (typeof d !== 'object' || d === null) return wrong('there is no drawing')
  return given({ show: piece(d.show, 0), back: color(d.back), says: text(d.says ?? '', 300), tap: d.tap === undefined ? undefined : text(d.tap, 200) }) as unknown as Drawing
}

/** Apple's sizes, by how wide the screen is. A screen in between gets those of the next smaller one. */
const SCREENS: [width: number, small: number, medium: number, large: number][] = [[320, 141, 292, 311], [360, 155, 329, 345], [390, 158, 338, 354], [414, 169, 360, 379], [428, 170, 364, 382]]
export function frames(width: number): Frame[] {
  const [, small, medium, large] = SCREENS.findLast(([w]) => w <= width) ?? SCREENS[0]
  const sides: Record<Size, [number, number]> = { small: [small, small], medium: [medium, small], large: [medium, large], circle: [72, 72], wide: [160, 72] }
  return SIZES.map((size) => ({ size, w: sides[size][0], h: sides[size][1] }))
}

/** Now, and every later moment at which it may look different. */
export function moments(hours: number[] = [], now = new Date()): Date[] {
  const day = [...new Set([0, ...hours])].filter((h) => Number.isInteger(h) && h >= 0 && h < 24).sort((a, b) => a - b).slice(0, 6)
  const all = Array.from({ length: DAYS + 1 }, (_, i) => day.map((h) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, h))).flat()
  return [now, ...all.filter((t) => t > now)]
}

/** Draws one widget for every size and moment. A drawing that is the same as the one before it is left out. */
export function ahead(w: Widget, data: unknown, sizes: Frame[], now = new Date()): Ready['at'] {
  const out: Ready['at'] = []
  for (const at of moments(w.hours, now)) {
    const looks: Looks = {}
    for (const f of sizes) { const d = w.draw(data, at, f); if (d) looks[f.size] = clean(d) }
    if (JSON.stringify(out.at(-1)?.looks) !== JSON.stringify(looks)) out.push({ time: at.getTime(), looks })
  }
  return out
}

/** The widgets of one app. One that goes wrong is left out and told about, and the others are still there. */
export function ready(of: { app: string; name: string; widgets: Widgets; data: unknown; link: (tap?: string) => string }, sizes: Frame[], trouble: (e: unknown) => void, now = new Date()): Ready[] {
  return Object.entries(of.widgets).flatMap(([key, w]) => {
    try { return [{ id: `${of.app}.${key}`, app: of.name, name: String(w.name), link: of.link(), at: ahead(w, of.data, sizes, now) }] } catch (e) { trouble(e); return [] }
  })
}

/** Puts all widgets on one line of time, because iOS keeps one for all of them. */
export function together(all: Ready[], now = Date.now()): Moment[] {
  const times = [...new Set([now, ...all.flatMap((r) => r.at.map((a) => a.time).filter((t) => t > now))])].sort((a, b) => a - b)
  return times.map((time) => ({ time, all: Object.fromEntries(all.flatMap((r) => { const a = r.at.findLast((x) => x.time <= time) ?? r.at[0]; return a ? [[r.id, { link: r.link, looks: a.looks }]] : [] })) }))
}

/** Every picture in a drawing, as something else: the phone keeps them as files. */
export function pictures(d: Drawing, change: (data: string) => string): Drawing {
  const go = (p: Piece): Piece => ('picture' in p ? { ...p, picture: change(p.picture) } : 'row' in p ? { ...p, row: p.row.map(go) } : 'column' in p ? { ...p, column: p.column.map(go) } : 'layers' in p ? { ...p, layers: p.layers.map(go) } : p)
  return { ...d, show: go(d.show) }
}

const DRAFT = 'draft:'
/** What an unfinished app is called here, so it never gets what was meant for the finished one. */
export const draftOf = (folder: string) => `${DRAFT}${folder}`
/** The page a tapped widget opens. */
export const opens = (app: string, apps: App[]): string => (app.startsWith(DRAFT) ? `/builder/${app.slice(DRAFT.length)}` : String(apps.find((a) => a.folder === app)?.open ?? '/'))
