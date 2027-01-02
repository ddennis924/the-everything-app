import { createRequire } from 'node:module'
import { createElement as h, type ComponentType, type ReactElement } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import { offered, offering, type PieceProps } from './offering'
import { Piece, useGiven } from './offers'
import { createStore } from './store'

const { renderToStaticMarkup } = createRequire(import.meta.url)('react-dom/server') as { renderToStaticMarkup: (what: ReactElement) => string }
vi.mock('./theme', () => ({ useDark: () => false }))

interface Data { names: string[] }
const store = createStore<Data>({ names: ['Fern'] })
let told: PieceProps
const offers = {
  list: { about: 'The list.', show: () => (p: PieceProps) => { told = p; return h('i', null, store.get().names.join()) } },
  names: { about: 'Their names.', give: (d: Data) => ({ names: d.names }) },
  broken: { about: 'Stops.', give: () => { throw new Error('No') } },
  gone: { about: 'Stops.', show: () => { throw new Error('No') } },
}
const draw = <P extends object>(what: ComponentType<P>, props: P, ...inside: string[]) => renderToStaticMarkup(h(what, props, ...inside))
let got: unknown
const Reader = ({ of }: { of: string }) => { got = useGiven(of); return null }

beforeEach(() => { offering.set(() => ({ plants: { offers, store } })); vi.spyOn(console, 'warn').mockImplementation(() => {}) })

it('shows a piece of another app, on its own data', () => {
  expect(draw(Piece, { of: 'plants/list', dark: true }, 'Nothing')).toBe('<i>Fern</i>')
  expect(told.dark).toBe(true)
})
it('shows what is in its place when it is not there or can not load', () => {
  for (const of of ['plants/gone', 'plants/names', 'plants/other', 'plants', 'plants/list/more', 'plants/toString', 'constructor/list', 'bees/list', '']) expect(draw(Piece, { of }, 'Nothing'), of).toBe('Nothing')
  offering.set(() => ({}))
  expect(draw(Piece, { of: 'plants/list' }, 'Nothing')).toBe('Nothing')
  expect(offered({}, 'plants/list')).toBe(null)
})
it('gives a copy of data, which can not change the app it is from', () => {
  draw(Reader, { of: 'plants/names' })
  expect(got).toEqual({ names: ['Fern'] })
  ;(got as Data).names.push('Mine')
  expect(store.get().names).toEqual(['Fern'])
  for (const of of ['plants/list', 'plants/broken', 'bees/names']) { draw(Reader, { of }); expect(got, of).toBe(null) }
})
