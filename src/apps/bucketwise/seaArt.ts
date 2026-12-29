// What lives under the pool's surface: drawings for the page below the pipe.
import { inked, range, rect, svg, type Paint } from './pipeArt'

export const FISH = { w: 66, h: 38 }
export const fish = (p: Paint, body: string, fin: string) => svg(-33, -19, 66, 38, `
  ${inked(p, 'M-14 0L-29 -11Q-25 0 -29 11z', fin)}${inked(p, 'M-4 -11Q3 -19 11 -11', fin)}${inked(p, 'M-17 0C-10 -14 14 -16 26 0C14 15 -10 13 -17 0z', body)}
  <path d="M6 -9Q1 0 6 9M-4 -3l4 3 -4 3M-10 -2l3 2 -3 2" fill="none" stroke="${p.line}" stroke-width="1.6" stroke-linecap="round"/><circle cx="15" cy="-3" r="4" fill="#fff" stroke="${p.line}" stroke-width="1.6"/><circle cx="16" cy="-3" r="1.700" fill="${p.line}"/>`.replace('1.700', '1.7'))

export const WEED = { w: 40, h: 84 }
export const weed = (p: Paint, color: string) => svg(0, 0, 40, 84, `
  ${inked(p, 'M10 84C2 66 16 56 9 38C5 28 9 18 14 12C14 24 20 32 17 46C14 60 20 70 17 84z', color)}${inked(p, 'M22 84C30 70 20 60 28 46C32 38 30 32 27 26C36 34 38 44 33 56C29 66 32 74 29 84z', color)}`)

/** The bottom of the pool, where the page ends. */
export const FLOOR = 128
export function floor(p: Paint, w: number): string {
  const x = w - 104
  return svg(0, 0, w, FLOOR, `
  <path d="M-5 62Q${w * 0.2} 38 ${w * 0.45} 56T${w + 5} 46V${FLOOR + 5}H-5z" fill="${p.hill}" stroke="${p.line}" stroke-width="1.8"/>
  ${inked(p, `M${x} 60h58v26h-58z`, '#d99a6c')}${inked(p, `M${x} 60q0 -22 29 -22t29 22z`, '#e8b184')}<path d="M${x + 14} 41v44M${x + 44} 41v44" stroke="${p.line}" stroke-width="1.6"/>${inked(p, `M${x + 23} 56h12v13h-12z`, '#f5d27f')}<circle cx="${x + 29}" cy="62" r="1.8" fill="${p.line}"/>
  ${[[-10, 84], [66, 86], [74, 82]].map(([dx, y]) => `<ellipse cx="${x + dx}" cy="${y}" rx="6.5" ry="4" fill="#f5d27f" stroke="${p.line}" stroke-width="1.6"/>`).join('')}
  <path d="M-5 92Q${w * 0.3} 74 ${w * 0.6} 90T${w + 5} 84V${FLOOR + 5}H-5z" fill="${p.hillMid}" stroke="${p.line}" stroke-width="1.8"/>
  <g transform="translate(96 104) rotate(-12)">${inked(p, 'M0 -13L4 -4L13 -4L6 2L9 11L0 6L-9 11L-6 2L-13 -4L-4 -4z', '#f0926f')}<circle cx="-2.5" r="1.2" fill="${p.line}"/><circle cx="2.5" r="1.2" fill="${p.line}"/></g>
  ${range(9).map((i) => rect(24 + ((i * 97) % (w - 40)), 104 + ((i * 7) % 17), 4, 1.8, p.line, 1)).join('')}`)
}
