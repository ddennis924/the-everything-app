// Draws the light around the star, dot by dot. It is a PNG, made row by row, so the phone can do it in small bits.

/** Made with many small steps. `done` has the picture once every step has run. */
export interface Job { steps: number; step: (i: number) => void; done: () => string }
/** Puts down one dot. All four from 0 to 1. */
type Put = (r: number, g: number, b: number, a: number) => void

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
let checks: Int32Array | null = null
function checksums() {
  if (checks) return checks
  const made = new Int32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    made[n] = c
  }
  checks = made
  return made
}

/** A picture of `w` by `h`, one row a step. */
function picture(w: number, h: number, dot: (x: number, y: number, put: Put) => void): Job {
  const table = checksums(), lines: string[] = []
  let text = '', held = 0, many = 0, crc = 0, a = 1, b = 0
  const byte = (v: number) => {
    crc = table[(crc ^ v) & 255] ^ (crc >>> 8)
    held = (held << 8) | v
    if (++many < 3) return
    text += LETTERS.charAt(held >>> 18) + LETTERS.charAt((held >>> 12) & 63) + LETTERS.charAt((held >>> 6) & 63) + LETTERS.charAt(held & 63)
    held = many = 0
  }
  const word = (v: number) => { byte((v >>> 24) & 255); byte((v >>> 16) & 255); byte((v >>> 8) & 255); byte(v & 255) }
  const chunk = (name: number, size: number, body: () => void) => {
    word(size)
    crc = -1
    word(name)
    body()
    word(~crc)
  }
  // What is in the picture itself counts for a second check.
  const part = (v: number) => {
    byte(v)
    a += v
    if (a >= 65521) a -= 65521
    b += a
    if (b >= 65521) b -= 65521
  }
  const put: Put = (r, g, l, o) => { part((r * 255 + 0.5) | 0); part((g * 255 + 0.5) | 0); part((l * 255 + 0.5) | 0); part((o * 255 + 0.5) | 0) }
  const row = (y: number) => {
    const first = y === 0, last = y === h - 1, size = 1 + w * 4
    if (first) {
      for (const v of [137, 80, 78, 71, 13, 10, 26, 10]) byte(v)
      chunk(0x49484452, 13, () => { word(w); word(h); byte(8); byte(6); byte(0); byte(0); byte(0) })
    }
    chunk(0x49444154, 5 + size + (first ? 2 : 0) + (last ? 4 : 0), () => {
      if (first) { byte(0x78); byte(1) }
      byte(last ? 1 : 0)
      byte(size & 255); byte(size >>> 8); byte(~size & 255); byte((~size >>> 8) & 255)
      part(0)
      for (let x = 0; x < w; x++) dot(x, y, put)
      if (last) { byte(b >>> 8); byte(b & 255); byte(a >>> 8); byte(a & 255) }
    })
    lines.push(text)
    text = ''
  }
  return {
    steps: h,
    step: row,
    done: () => {
      chunk(0x49454e44, 0, () => {})
      if (many === 1) text += `${LETTERS.charAt(held >>> 2)}${LETTERS.charAt((held & 3) << 4)}==`
      if (many === 2) text += `${LETTERS.charAt(held >>> 10)}${LETTERS.charAt((held >>> 4) & 63)}${LETTERS.charAt((held & 15) << 2)}=`
      return `data:image/png;base64,${lines.join('')}${text}`
    },
  }
}

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const smooth = (from: number, to: number, v: number) => { const t = clamp((v - from) / (to - from)); return t * t * (3 - 2 * t) }

/** Soft chance, from 0 to 1, the same every time. Only for places above 0. Written out in full, because it runs very often. */
function cloud(x: number, y: number, z: number): number {
  const i = x | 0, j = y | 0, k = z | 0
  let u = x - i, v = y - j, w = z - k
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w)
  const p = ((34 * i + 1) * i) % 289 + j, q = ((34 * i + 35) * (i + 1)) % 289 + j
  const a = ((34 * p + 1) * p) % 289 + k, b = ((34 * p + 35) * (p + 1)) % 289 + k, c = ((34 * q + 1) * q) % 289 + k, d = ((34 * q + 35) * (q + 1)) % 289 + k
  const a0 = ((34 * a + 1) * a) % 289, a1 = ((34 * a + 35) * (a + 1)) % 289, b0 = ((34 * b + 1) * b) % 289, b1 = ((34 * b + 35) * (b + 1)) % 289
  const c0 = ((34 * c + 1) * c) % 289, c1 = ((34 * c + 35) * (c + 1)) % 289, d0 = ((34 * d + 1) * d) % 289, d1 = ((34 * d + 35) * (d + 1)) % 289
  const near = (a0 + (c0 - a0) * u) * (1 - v) + (b0 + (d0 - b0) * u) * v, far = (a1 + (c1 - a1) * u) * (1 - v) + (b1 + (d1 - b1) * u) * v
  return (near + (far - near) * w) / 288
}
/** Big shapes with smaller ones in them. */
function clouds(x: number, y: number, z: number, deep: number): number {
  let sum = 0, by = 0.5, all = 0
  for (let n = 0; n < deep; n++) {
    sum += by * cloud(x, y, z)
    all += by
    by *= 0.5
    x = x * 2.03 + 3.7; y = y * 2.03 + 1.9; z = z * 2.03 + 5.3
  }
  return sum / all
}

/** How much wider than the star the picture of its light is. */
export const CORONA = 3
/** Thin, warm light around the star, in fine threads. */
export const corona = (size: number): Job => picture(size, size, (x, y, put) => {
  const px = ((x + 0.5) / size - 0.5) * 2 * CORONA, py = ((y + 0.5) / size - 0.5) * 2 * CORONA, r = Math.sqrt(px * px + py * py)
  if (r < 0.9 || r > CORONA) return put(0, 0, 0, 0)
  const dx = px / r, dy = py / r, threads = clouds(dx * 2.2 + 20, dy * 2.2 + 20, r * 0.3 + 20, 3) * 0.6 + clouds(dx * 8 + 40, dy * 8 + 40, r * 0.5 + 9, 2) * 0.4
  const light = ((0.06 + 1.7 * threads * threads) / (r * r * r) + 0.3 * Math.exp(-Math.abs(r - 1) * 10)) * (1 - smooth(1.6, CORONA, r))
  put(1, 0.8, 0.6, clamp(light * 0.72))
})
