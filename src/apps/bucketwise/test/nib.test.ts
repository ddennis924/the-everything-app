import { expect, it } from 'vitest'
import { CATEGORIES, INCOME, NOT_COUNTED } from '../core/spending'
import { icon } from '../icons'
import { flatten, nib, through } from '../nib'
import { AT, cloud, drinker, glassPipe, LOOKS, paint, park, pipeWater, portrait, swimmer, waves } from '../pipeArt'
import { fish, floor, weed } from '../seaArt'

it('follows straight and curved commands, relative or not, to the right place', () => {
  const end = (d: string) => flatten(d).at(-1)!.points.at(-1)!.map((n) => Math.round(n * 100) / 100)
  expect(end('M10 10L30 10V40H5')).toEqual([5, 40])
  expect(end('m10 10l20 0v30h-25')).toEqual([5, 40])
  expect(end('M0 0q5 -5 10 0t10 0t10 0')).toEqual([30, 0])
  expect(end('M0 0C0 10 10 10 10 0c0 -10 10 -10 10 0')).toEqual([20, 0])
  expect(end('M0 0C0 10 10 10 10 0S20 -10 20 0')).toEqual([20, 0])
  expect(end('M5 5L20 5L20 20z')).toEqual([5, 5])
})
it('keeps separate strokes apart', () => {
  expect(flatten('M0 0l5 5M20 20l5 5').length).toBe(2)
})
it('draws the same thing every time, with no broken numbers', () => {
  const d = nib(through([[0, 0], [40, 5], [30, 50]]), 2)
  expect(d).toBe(nib(through([[0, 0], [40, 5], [30, 50]]), 2))
  expect(d).not.toMatch(/NaN|undefined|Infinity/)
})
it('draws every picture in the app without a broken number', () => {
  for (const p of [paint(false), paint(true)]) {
    const place = { left: 0, width: 390, height: AT.end }, lines = Object.keys({ ...CATEGORIES, ...INCOME, ...NOT_COUNTED, ...LOOKS })
    const pictures = [
      ...lines.flatMap((id) => [icon(p, id), portrait(p, id)]),
      ...lines.flatMap((id) => (['thirsty', 'full', 'over'] as const).flatMap((mood) => [drinker(p, id, 0, mood, null), drinker(p, id, 1, mood, 1.4)])),
      ...(['good', 'worried', 'dry'] as const).map((state) => swimmer(p, state)),
      park(p, place), pipeWater(p, place, 1, [{ x: 60, flow: 0.4 }]), glassPipe(p, place, [{ x: 60, width: 12 }]), cloud(p), waves(p, 456, 40),
      fish(p, '#000', '#fff'), weed(p, '#000'), floor(p, 390),
    ]
    for (const picture of pictures) expect(picture).not.toMatch(/NaN|undefined|Infinity/)
  }
})
