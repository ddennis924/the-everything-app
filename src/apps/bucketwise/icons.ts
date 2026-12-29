// A small drawing for each line, in the same ink as the pipe. Each fits in 28 by 28, around 0, 0.
import { nib, oval, wobble } from './nib'
import type { Paint } from './pipeArt'

const red = '#b8593f', gold = '#d2ab4e', green = '#8e935c', blue = '#6f98a3', plum = '#8b7690', paper = '#f7eed9'
/** What to fill, with what, and which lines go on top. */
const ICONS: Record<string, [shape: string, fill: string, lines?: string]> = {
  housing: ['M-10 -1L0 -11L11 -1L8 -1V10H-7V-1z', plum, 'M-2 10V3H3V10'],
  utilities: ['M2 -12L-7 2H-1L-3 12L8 -3H1z', gold],
  groceries: ['M-5 -5C-2 -9 4 -9 6 -4L-1 12z', '#c8743a', 'M0 -8L-5 -12M1 -8V-13M2 -8L7 -12M-2 0l4 1'],
  dining: ['M-8 -4H6V5C6 9 3 10 -1 10S-8 9 -8 5z', red, 'M6 -2C11 -3 11 5 6 4M-4 -7q-2 -2 0 -5M1 -7q-2 -2 0 -5'],
  transport: ['M-12 6V0L-7 -1L-4 -7H5L8 -1L12 1V6z', blue, 'M-7 -1H8M0 -7V-1' + oval(-6, 7, 3, 3) + oval(6, 7, 3, 3)],
  loans: ['M-8 -11H6L9 -7V11H-8z', paper, 'M-4 -5H4M-4 0H5M-4 5H2'],
  medical: ['M-3 -10H4V-3H11V4H4V11H-3V4H-10V-3H-3z', red],
  shopping: ['M-8 -4H8L10 11H-10z', '#a9745a', 'M-4 -2C-5 -12 5 -12 4 -2'],
  home: ['M-9 -10H5L9 -6L4 -4H-9z', red, 'M-3 -4L-2 12M1 -4L1 12'],
  personal: [oval(-5, 7, 4, 4) + oval(5, 7, 4, 4), plum, 'M-3 4L6 -11M3 4L-6 -11'],
  fun: ['M-12 -6H12V-2C9 -2 9 3 12 3V7H-12V3C-9 3 -9 -2 -12 -2z', gold, 'M4 -5v3M4 0v2M4 4v2'],
  travel: ['M-12 1L-9 0L-6 2L0 1L-6 -9L-3 -10L5 -1L11 -3C14 -3 13 1 11 2L-7 7z', blue],
  services: ['M-4 -11L-1 -6L3 -7L6 -11C10 -6 8 -1 3 -1L-5 11L-9 8L-2 -3C-6 -5 -7 -8 -4 -11z', '#9a9484'],
  giving: ['M-10 -4H10V1H8V11H-8V1H-10z', green, 'M0 -4V11M0 -4C-8 -5 -7 -13 0 -5C6 -13 8 -5 0 -4'],
  fees: ['M-11 -4L0 -11L11 -4z', '#9a9484', 'M-8 -3V8M-3 -3V8M3 -3V8M8 -3V8M-11 10H11'],
  cash: ['M-12 -6H12V7H-12z', green, oval(0, 0.5, 3.5, 4)],
  other: [oval(0, 0, 11, 11), paper, 'M-4 -3C-4 -9 5 -8 4 -3C3 0 0 0 0 3M0 6v2'],
  income: [oval(0, 0, 11, 11), gold, 'M4 -5C-2 -8 -6 -2 0 0S4 6 -4 5M0 -8V8'],
  interest: ['M-11 10V4H-6V10zM-3 10V-1H2V10zM5 10V-7H10V10z', green],
  moneyin: [oval(0, 0, 11, 11), green, 'M0 -6V6M-6 0H6'],
  invest: ['M-11 10V4H-6V10zM-3 10V-1H2V10zM5 10V-7H10V10z', plum],
  saving: ['M-7 -6H7C11 0 10 11 0 11S-11 0 -7 -6z', '#c79a9a', 'M-6 -9H6M-3 1H4'],
  card: ['M-12 -8H12V8H-12z', blue, 'M-12 -3H12M-8 4H-3'],
  transfer: ['M-12 -4L-5 -10V-6H9V-2H-5V2zM12 5L5 -1V3H-8V7H5V11z', blue],
  taxes: ['M-8 -11H8V11L4 8L0 11L-4 8L-8 11z', paper, 'M-4 -6H4M-4 -1H4M-4 4H1'],
  ignore: ['M-12 0C-6 -9 6 -9 12 0C6 9 -6 9 -12 0z', paper, `${oval(0, 0, 3, 3)}M-9 9L10 -10`],
}

/** Only the drawing, to put inside another one. Empty for lines you added. */
export function picture(p: Paint, id: string): string {
  if (!ICONS[id]) return ''
  const [shape, fill, lines] = ICONS[id]
  return `<path d="${wobble(shape, 0.4)}" fill="${fill}" transform="translate(.8 .7)"/><path d="${nib(shape, 1.9, 0.4)}${lines ? nib(lines, 1.7, 0.4) : ''}" fill="${p.line}"/>`
}
export const icon = (p: Paint, id: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-14 -14 28 28">${picture(p, ICONS[id] ? id : 'other')}</svg>`
