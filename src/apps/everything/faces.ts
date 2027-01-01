import { drawAsImage, FilterMode, Image, ImageFormat, MipmapMode, type SkImage } from '@shopify/react-native-skia'
import { launchImageLibraryAsync } from 'expo-image-picker'
import { createElement } from 'react'
import { saved } from '../../kit/saved'
import { faceStamp, stamps } from './stamps'

/** Small round faces, by the friend's id. Yours is under 0. They stay on this iPhone. */
export const faces = saved<Record<string, string>>('everything.faces', {})
export const YOU = 0
/** The small one for the Home Screen is made again from the new face. */
const dropStamp = (id: number) => stamps.set(({ [faceStamp(id)]: _, ...rest }) => rest)
export const setFace = (id: number, face: string) => { dropStamp(id); faces.set((f) => ({ ...f, [id]: face })) }
export const dropFace = (id: number) => { dropStamp(id); faces.set(({ [id]: _, ...rest }) => rest) }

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
/** The square around one face, made small. */
export async function cut(image: SkImage, { w, h }: Pick<Photo, 'w' | 'h'>, x: number, y: number, r: number): Promise<string> {
  const by = SIDE / (r * 2)
  const small = await drawAsImage(createElement(Image, { image, x: (r - x) * by, y: (r - y) * by, width: w * by, height: h * by, fit: 'fill', sampling: { filter: FilterMode.Linear, mipmap: MipmapMode.Linear } }), { width: SIDE, height: SIDE })
  if (!small) throw new Error('The face could not be cut out. Try another photo.')
  return `data:image/jpeg;base64,${small.encodeToBase64(ImageFormat.JPEG, 84)}`
}
