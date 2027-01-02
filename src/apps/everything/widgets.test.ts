import { beforeEach, expect, it } from 'vitest'
import { ahead, clean } from '../../kit/widgetData'
import { addFriend, empty, type Data } from './core'
import { alienStamp, faceStamp, stamps } from './stamps'
import { widgets } from './widgets'

const day = '2027-02-01', noon = new Date(2027, 1, 1, 12), evening = new Date(2027, 1, 1, 18)
const many = (n: number, close = (i: number) => 0.9 - i * 0.1): Data => Array.from({ length: n }, (_, i) => i).reduce((d, i) => addFriend(d, `Friend ${i}`, Math.max(0.05, close(i)), i * 1.3, day), { ...empty, asked: day })
const SIZES = { small: [158, 158], medium: [338, 158], large: [338, 354] } as const
const drawn = (d: Data, at = noon, size: keyof typeof SIZES = 'small') => clean(widgets.closest.draw(d, at, { size, w: SIZES[size][0], h: SIZES[size][1] })!)
const sizes = Object.keys(SIZES) as (keyof typeof SIZES)[]
beforeEach(() => stamps.set(() => ({})))

it('shows the closest friends, however many there are', () => {
  for (const at of [noon, evening]) for (const size of sizes) for (const n of [0, 1, 2, 3, 5, 8, 30]) expect(JSON.stringify(drawn({ ...many(n), asked: '2027-01-31' }, at, size))).not.toMatch(/null|NaN/)
  expect(drawn(many(8)).says).toBe('Closest to you: Friend 0, Friend 1, Friend 2, Friend 3 and 4 more.')
})
it('asks about the day before, until you answered', () => {
  for (const at of [noon, evening]) expect(drawn({ ...many(3), asked: '2027-01-31' }, at).says).not.toContain('Who did you')
  expect(drawn({ ...many(3), asked: '2027-01-30' }).says).toContain('Who did you talk to?')
  expect(drawn(many(3), evening).says).not.toContain('Who did you')
  expect(drawn(many(3)).tap).toBe('question')
})
it('gives iOS only a few different drawings for a week, so it is quick', () => {
  const frames = sizes.map((size) => ({ size, w: SIZES[size][0], h: SIZES[size][1] }))
  expect(ahead(widgets.closest, many(30, (i) => 0.9 - i * 0.028), frames, noon).length).toBeLessThan(8)
})
it('uses a photo or an alien once the app has made it', () => {
  const photo = 'data:image/jpeg;base64,AAAA', alien = 'data:image/png;base64,BBBB'
  stamps.set(() => ({ [faceStamp(1)]: photo, [alienStamp(2, 1, 'happy')]: alien }))
  const show = JSON.stringify(drawn(many(2)).show)
  expect(show).toContain(photo)
  expect(show).toContain(alien)
})
it('keeps everyone inside the widget and off each other', () => {
  for (const at of [noon, evening]) for (const size of sizes) for (let n = 1; n <= 34; n++) {
    const [w, h] = SIZES[size], show = drawn({ ...many(n, (i) => 0.9 - i * 0.028), asked: at === noon ? day : '2027-01-30' }, at, size).show as unknown as { layers: { shape?: string; line?: number; w: number; at?: [number, number]; text?: string }[] }
    const big = show.layers.filter((p) => p.shape === 'circle' && !p.line && p.w > 14).map((p) => ({ r: p.w / 2, x: p.at?.[0] ?? 0, y: p.at?.[1] ?? 0 })), where = `${size} with ${n}, ${at.getHours()}, faces of ${Math.round(Math.min(...show.layers.filter((p) => p.shape === 'circle' && p.w > 14).map((p) => p.w)))}`
    expect(big, where).toHaveLength(Math.min(n, { small: 12, medium: 18, large: 30 }[size]) + 1)
    for (const t of show.layers.filter((p) => p.text)) expect(Math.abs(t.at![1]) + 6, where).toBeLessThan(h / 2)
    for (const b of big) expect(b.r, where).toBeGreaterThanOrEqual(11)
    // With names, as long as there is room for them.
    if (size === 'large' || (size === 'medium' && n <= 12)) expect(show.layers.filter((p) => p.text?.startsWith('Friend')), where).toHaveLength(Math.min(n, 30))
    for (const [i, a] of big.entries()) {
      expect(Math.abs(a.x) + a.r, where).toBeLessThan(w / 2)
      expect(Math.abs(a.y) + a.r, where).toBeLessThan(h / 2)
      for (const b of big.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y), where).toBeGreaterThan(a.r + b.r)
    }
  }
})
