// Shapes and sizes for drawing the card, worked out without a screen.

/** About how wide words are in narrow letters 1 high. */
const wide = (text: string) => [...text].reduce((n, ch) => n + (/[iljtfr.,'’!:() -]/.test(ch) ? 0.3 : /[mwMW@%]/.test(ch) ? 0.76 : /[A-Z]/.test(ch) ? 0.56 : 0.49), 0)

/** The largest letters that fit these words in a square, broken only between words. Measured in advance, so it is the same everywhere. */
export function fit(text: string, width: number, height: number, most: number): number {
  const words = text.split(/ |(?<=-)/).map(wide)
  for (let size = most; size > 9; size -= 0.5) {
    const room = width / size
    let lines = 1, used = 0
    for (const w of words) {
      if (used && used + 0.3 + w > room) {
        lines++
        used = 0
      }
      used += (used ? 0.3 : 0) + w
    }
    if (words.every((w) => w <= room) && lines * size * LEADING <= height) return size
  }
  return 9
}
export const LEADING = 1.02

/** The edge of a blot of ink, never quite round. The same square always gets the same blot. In a box of 100 by 100. */
export function blot(seed: number, radius: number): string {
  const at = (i: number) => {
    const a = (i / 14) * Math.PI * 2, r = radius * (1 + 0.026 * Math.sin(a * 2 + seed * 1.7) + 0.025 * Math.sin(a * 3 + seed * 2.9) + 0.015 * Math.sin(a * 5 + seed))
    return [50 + r * Math.cos(a), 50 + r * Math.sin(a)]
  }
  const p = Array.from({ length: 14 }, (_, i) => at(i)), n = (x: number) => x.toFixed(1)
  const mid = (i: number) => [(p[i % 14][0] + p[(i + 1) % 14][0]) / 2, (p[i % 14][1] + p[(i + 1) % 14][1]) / 2].map(n).join(' ')
  return `M${mid(13)}${p.map((q, i) => `Q${q.map(n).join(' ')} ${mid(i)}`).join('')}Z`
}
