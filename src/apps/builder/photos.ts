import type { ComponentRef, RefObject } from 'react'
import { Platform, type View } from 'react-native'

// Photos you show Claude. They are made small on the phone, because Claude looks at no more than this.

export const LONG = 1568
type Skia = typeof import('@shopify/react-native-skia')
type Picture = import('@shopify/react-native-skia').SkImage
const skia = () => require('@shopify/react-native-skia') as Skia

function small(image: Picture): string {
  const { Skia, ImageFormat, FilterMode, MipmapMode } = skia(), w = image.width(), h = image.height(), by = Math.min(1, LONG / Math.max(w, h)), to = { width: Math.round(w * by), height: Math.round(h * by) }
  const page = Skia.Surface.Make(to.width, to.height)
  if (!page) return image.encodeToBase64(ImageFormat.JPEG, 70)
  page.getCanvas().drawImageRectOptions(image, Skia.XYWHRect(0, 0, w, h), Skia.XYWHRect(0, 0, to.width, to.height), FilterMode.Linear, MipmapMode.Linear)
  page.flush()
  return page.makeImageSnapshot().encodeToBase64(ImageFormat.JPEG, 80)
}
function shrink(base64: string): string {
  // A browser, for a quick look, doesn't have the drawing kit loaded.
  if (Platform.OS === 'web') return base64
  const { Skia } = skia(), image = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBase64(base64))
  return image ? small(image) : base64
}

/** Photos from your library, or one from the camera. None when you change your mind. */
export async function pick(from: 'camera' | 'library', most: number): Promise<string[]> {
  const { launchCameraAsync, launchImageLibraryAsync, requestCameraPermissionsAsync } = require('expo-image-picker') as typeof import('expo-image-picker')
  if (from === 'camera' && !(await requestCameraPermissionsAsync()).granted) throw new Error('Everything may not use the camera. You can allow it in the Settings app.')
  const how = { mediaTypes: ['images' as const], base64: true, quality: 0.7 }
  const got = from === 'camera' ? await launchCameraAsync(how) : await launchImageLibraryAsync({ ...how, allowsMultipleSelection: most > 1, selectionLimit: most })
  return (got.assets ?? []).flatMap((a) => (a.base64 ? [shrink(a.base64)] : []))
}

/** The app as you see it now. */
export async function screenOf(view: RefObject<ComponentRef<typeof View> | null>): Promise<string> {
  const image = await skia().makeImageFromView(view as never)
  if (!image) throw new Error("This screen can't be shown to Claude.")
  return small(image)
}
