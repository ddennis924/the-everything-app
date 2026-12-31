import { DOT, drawn, onDot, THICK, type Box, type Mark } from './marks'

/** The same as flat.ts, for a quick look in a browser, which doesn't have the drawing kit loaded. */
export async function flat(picture: string | null, box: Box, marks: readonly Mark[]): Promise<string> {
  const page = document.createElement('canvas'), x = page.getContext('2d')!
  page.width = box.width * 2
  page.height = box.height * 2
  x.scale(2, 2)
  x.fillStyle = '#ffffff'
  x.fillRect(0, 0, box.width, box.height)
  if (picture) {
    const image = new Image()
    image.src = `data:image/jpeg;base64,${picture}`
    await image.decode()
    x.drawImage(image, 0, 0, box.width, box.height)
  }
  x.translate(-box.x, -box.y)
  x.lineWidth = THICK
  x.lineCap = x.lineJoin = 'round'
  x.font = 'bold 16px sans-serif'
  x.textAlign = 'center'
  for (const m of drawn(marks)) {
    x.strokeStyle = x.fillStyle = m.color
    if ('path' in m) { x.stroke(new Path2D(m.path)); continue }
    x.beginPath()
    x.arc(m.at[0], m.at[1], DOT, 0, 7)
    x.fill()
    x.fillStyle = onDot(m.color)
    x.fillText(m.label, m.at[0], m.at[1] + 5.5)
  }
  return page.toDataURL('image/jpeg', 0.85).split(',')[1]
}
