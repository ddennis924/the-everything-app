import { DOT, drawn, onDot, THICK, type Box, type Mark } from './marks'
import { LONG } from './photos'

/** One picture of what was there and what you drew on it. `box` is where the picture was on the screen. */
export async function flat(picture: string | null, box: Box, marks: readonly Mark[]): Promise<string> {
  const { Skia, ImageFormat, FilterMode, MipmapMode, PaintStyle, StrokeCap, StrokeJoin, matchFont } = require('@shopify/react-native-skia') as typeof import('@shopify/react-native-skia')
  const by = LONG / Math.max(box.width, box.height), page = Skia.Surface.Make(Math.round(box.width * by), Math.round(box.height * by))
  if (!page) throw new Error("This drawing can't be saved. Try again.")
  const canvas = page.getCanvas(), paint = Skia.Paint()
  canvas.clear(Skia.Color('#ffffff'))
  canvas.scale(by, by)
  const image = picture && Skia.Image.MakeImageFromEncoded(Skia.Data.fromBase64(picture))
  if (image) canvas.drawImageRectOptions(image, Skia.XYWHRect(0, 0, image.width(), image.height()), Skia.XYWHRect(0, 0, box.width, box.height), FilterMode.Linear, MipmapMode.Linear)
  canvas.translate(-box.x, -box.y)
  paint.setAntiAlias(true)
  paint.setStrokeWidth(THICK)
  paint.setStrokeCap(StrokeCap.Round)
  paint.setStrokeJoin(StrokeJoin.Round)
  const font = matchFont({ fontFamily: 'Helvetica', fontSize: 16, fontWeight: 'bold' })
  for (const m of drawn(marks)) {
    paint.setColor(Skia.Color(m.color))
    if ('path' in m) {
      paint.setStyle(PaintStyle.Stroke)
      const path = Skia.Path.MakeFromSVGString(m.path)
      if (path) canvas.drawPath(path, paint)
    } else {
      paint.setStyle(PaintStyle.Fill)
      canvas.drawCircle(m.at[0], m.at[1], DOT, paint)
      paint.setColor(Skia.Color(onDot(m.color)))
      canvas.drawText(m.label, m.at[0] - font.measureText(m.label).width / 2, m.at[1] + 5.5, paint, font)
    }
  }
  page.flush()
  return page.makeImageSnapshot().encodeToBase64(ImageFormat.JPEG, 85)
}
