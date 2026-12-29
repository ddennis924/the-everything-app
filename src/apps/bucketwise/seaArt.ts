// What lives under the pool's surface: drawings for the page below the pipe, in the same scratchy ink.
import { hatch, nib, oval, wobble } from './nib'
import { ink, inked, range, svg, type Paint } from './pipeArt'

export const FISH = { w: 74, h: 44 }
export const fish = (p: Paint, body: string, fin: string) => svg(-37, -22, 74, 44, `
  ${inked(p, 'M-15 0L-33 -14L-27 -3L-34 1L-26 4L-32 14z', fin)}${inked(p, 'M-8 -10L-5 -19L0 -14L4 -20L7 -14L12 -17L13 -9z', fin, 1.8)}
  ${inked(p, 'M-18 0C-10 -15 14 -17 27 -4L22 1L27 6C14 17 -10 14 -18 0z', body, 2.2)}${ink(p, `M4 -9Q-1 0 4 10M-9 -4l3 4l-3 4M-3 -5l3 5l-3 5${hatch(4, 5, 8, 7, 3)}`, 1.3)}
  ${inked(p, oval(14, -5, 5, 5.4), p.bone, 1.8, 0.4)}<circle cx="15.5" cy="-5.5" r="1.5" fill="${p.line}"/>${ink(p, 'M8 -12L19 -10', 2)}${inked(p, 'M20 1l2 -4l2 4zM21 2l2 4l2 -3z', p.bone, 1, 0.2)}`)

export const WEED = { w: 40, h: 88 }
export const weed = (p: Paint, color: string) => svg(0, 0, 40, 88, `
  ${inked(p, 'M10 88C1 68 16 58 8 40C4 28 9 16 15 8C13 22 21 32 17 46C13 60 20 72 17 88z', color)}${inked(p, 'M22 88C31 72 19 62 28 46C32 38 29 30 26 22C37 34 39 46 33 58C28 68 33 76 29 88z', color)}${ink(p, `M12 82C8 66 17 56 12 40M25 84C28 72 24 64 30 48`, 1.2)}`)

/** The bottom of the pool, where the page ends. */
export const FLOOR = 128
export function floor(p: Paint, w: number): string {
  const x = w - 108
  const ground = (d: string, fill: string) => `<path d="${wobble(`${d}V${FLOOR + 8}H-8z`)}" fill="${fill}"/>${ink(p, d, 2.2)}`
  const bone = `M40 96L72 88M40 96l-6 -4M40 96l-5 5M72 88l4 -5M72 88l6 3`
  return svg(0, 0, w, FLOOR, `
  ${ground(`M-8 62Q${w * 0.2} 38 ${w * 0.45} 56T${w + 8} 46`, p.hill)}
  ${inked(p, `M${x} 58L${x + 60} 62L${x + 57} 88L${x - 1} 85z`, p.trunk, 2.4)}${inked(p, `M${x - 2} 57C${x - 2} 34 ${x + 14} 28 ${x + 32} 30C${x + 52} 32 ${x + 64} 42 ${x + 62} 61z`, p.band, 2.4)}${ink(p, `M${x + 14} 34L${x + 13} 86M${x + 46} 36L${x + 45} 87${hatch(x + 58, 66, 9, 18, 4)}${hatch(x + 58, 42, 8, 14, 4)}`, 1.7)}${inked(p, oval(x + 29, 62, 6, 7), '#d2ab4e')}${ink(p, `M${x + 29} 59v6`, 2.4)}
  ${[[-12, 86], [70, 88], [80, 83]].map(([dx, y]) => inked(p, oval(x + dx, y, 7, 4), '#d2ab4e', 1.7)).join('')}
  ${ground(`M-8 92Q${w * 0.3} 74 ${w * 0.6} 90T${w + 8} 84`, p.hillMid)}
  <g transform="translate(116 0)">${`<path d="${nib(bone, 5)}" fill="${p.line}"/><path d="${nib(bone, 2.6)}" fill="${p.bone}"/>`}</g><g transform="translate(70 104) rotate(-14)">${inked(p, 'M0 -15L5 -5L15 -5L7 2L11 13L0 7L-10 13L-7 2L-15 -4L-5 -5z', p.band)}${ink(p, 'M0 -8v6M7 -2l-5 2M-7 -2l5 2M4 7l-2 -4M-4 7l2 -4', 1.3)}</g>
  ${ink(p, range(Math.round(w / 12)).map((i) => `M${(i * 97) % w} ${98 + ((i * 13) % 28)}l${4 + (i % 4) * 3} ${(i % 3) - 1}`).join(''), 1.3, 1, 0.6)}`)
}
