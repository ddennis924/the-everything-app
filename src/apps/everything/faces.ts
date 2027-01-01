import { FilterMode, ImageFormat, MipmapMode, Skia, type SkImage } from '@shopify/react-native-skia'
import { launchImageLibraryAsync } from 'expo-image-picker'
import { saved } from '../../kit/saved'

/** Small round faces, by the friend's id. Yours is under 0. They stay on this iPhone. */
export const faces = saved<Record<string, string>>('everything.faces', {})
export const YOU = 0
export const setFace = (id: number, face: string) => faces.set((f) => ({ ...f, [id]: face }))
export const dropFace = (id: number) => faces.set(({ [id]: _, ...rest }) => rest)

export interface Photo { image: SkImage; uri: string; w: number; h: number }

/** A piece of a picture, in a size of its own. */
function draw(image: SkImage, x: number, y: number, w: number, h: number, toW: number, toH: number, quality: number): SkImage | string {
  const page = Skia.Surface.Make(toW, toH)
  if (!page) return ''
  page.getCanvas().drawImageRectOptions(image, Skia.XYWHRect(x, y, w, h), Skia.XYWHRect(0, 0, toW, toH), FilterMode.Linear, MipmapMode.Linear)
  page.flush()
  return page.makeImageSnapshot().encodeToBase64(ImageFormat.JPEG, quality)
}

/** One photo of yours, made small enough to work with. Null when you change your mind. */
export async function pickPhoto(): Promise<Photo | null> {
  const got = await launchImageLibraryAsync({ mediaTypes: ['images'], base64: true, quality: 0.9 }), base64 = got.assets?.[0]?.base64
  if (!base64) return null
  const full = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBase64(base64))
  if (!full) throw new Error('This photo could not be opened. Try another one.')
  const by = Math.min(1, 2000 / Math.max(full.width(), full.height())), w = Math.round(full.width() * by), h = Math.round(full.height() * by)
  const small = draw(full, 0, 0, full.width(), full.height(), w, h, 88), image = typeof small === 'string' && small ? Skia.Image.MakeImageFromEncoded(Skia.Data.fromBase64(small)) : null
  if (!image) throw new Error('This photo could not be opened. Try another one.')
  return { image, uri: `data:image/jpeg;base64,${small as string}`, w, h }
}

/** The square around one face. */
export const cut = ({ image }: Photo, x: number, y: number, r: number) => `data:image/jpeg;base64,${draw(image, x - r, y - r, r * 2, r * 2, 240, 240, 82) as string}`
