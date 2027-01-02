import { drawAsImage, FilterMode, Image, ImageFormat, MipmapMode, type SkImage } from '@shopify/react-native-skia'
import { launchImageLibraryAsync } from 'expo-image-picker'
import { createElement } from 'react'
import { saved } from '../../kit/saved'
import { printOf, type Lent } from './match'
import { faceStamp, stamps } from './stamps'

/** Small round faces, by the friend's id. Yours is under 0. They stay on this iPhone. */
export const faces = saved<Record<string, string>>('everything.faces', {})
export const YOU = 0
/** The small one for the Home Screen is made again from the new face. */
const dropStamp = (id: number) => stamps.set(({ [faceStamp(id)]: _, ...rest }) => rest)
/** By the friend's id: what is known about their photo in Contacts. */
export const lent = saved<Record<string, Lent>>('everything.lent', {})
const own = (id: number) => lent.set((all) => ({ ...all, [id]: { print: all[id]?.print ?? '', on: false } }))
const put = (id: number, face: string) => { dropStamp(id); faces.set((f) => ({ ...f, [id]: face })) }
const take = (id: number) => { dropStamp(id); faces.set(({ [id]: _, ...rest }) => rest) }
/** A photo you chose yourself. Contacts never replaces it. */
export const setFace = (id: number, face: string) => { own(id); put(id, face) }
/** The one from Contacts, which follows what is there. */
export const lendFace = (id: number, face: string, print: string) => { lent.set((all) => ({ ...all, [id]: { print, on: true } })); put(id, face) }
/** The same photo from Contacts doesn't come back by itself. */
export const dropFace = (id: number) => { own(id); take(id) }
/** For a friend who is removed. */
export const forgetFace = (id: number) => { lent.set(({ [id]: _, ...rest }) => rest); take(id) }

/** `uri` is for showing it, and `data` for cutting a piece out of it. */
export interface Photo { uri: string; data: string; w: number; h: number }

/** Photos of yours, in the order you tapped them. None when you change your mind. */
export async function pickPhotos(most = 1): Promise<Photo[]> {
  const got = await launchImageLibraryAsync({ mediaTypes: ['images'], base64: true, ...(most > 1 ? { quality: 0.6, allowsMultipleSelection: true, selectionLimit: most, orderedSelection: true } : { quality: 0.8 }) }), all = got.assets ?? []
  const good = all.flatMap((p): Photo[] => (p.base64 && p.width && p.height ? [{ uri: p.uri, data: `data:image/jpeg;base64,${p.base64}`, w: p.width, h: p.height }] : []))
  if (all.length && !good.length) throw new Error('This could not be opened. Try another photo.')
  return good
}

const SIDE = 480
const square = (image: SkImage, { w, h }: Pick<Photo, 'w' | 'h'>, x: number, y: number, r: number, side: number) => {
  const by = side / (r * 2)
  return drawAsImage(createElement(Image, { image, x: (r - x) * by, y: (r - y) * by, width: w * by, height: h * by, fit: 'fill', sampling: { filter: FilterMode.Linear, mipmap: MipmapMode.Linear } }), { width: side, height: side })
}
/** The square around one face, made small. */
export async function cut(image: SkImage, size: Pick<Photo, 'w' | 'h'>, x: number, y: number, r: number): Promise<string> {
  const small = await square(image, size, x, y, r, SIDE)
  if (!small) throw new Error('The face could not be cut out. Try another photo.')
  return `data:image/jpeg;base64,${small.encodeToBase64(ImageFormat.JPEG, 84)}`
}
const middle = (image: SkImage) => { const w = image.width(), h = image.height(); return [{ w, h }, w / 2, h / 2, Math.min(w, h) / 2] as const }
/** The middle of a whole picture, as a face. */
export const cutMiddle = (image: SkImage) => cut(image, ...middle(image))
/** How a picture looks in a few dots, to see later whether it is another one. */
export async function printFrom(image: SkImage): Promise<string> {
  const small = await square(image, ...middle(image), 32), dots = small?.readPixels()
  if (!small || !dots) throw new Error('This photo could not be read.')
  return printOf(dots, small.width(), small.height())
}
