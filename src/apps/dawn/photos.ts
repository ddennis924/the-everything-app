/** Real photographs from Unsplash, all quiet and far away. Each day has the next one. */
const PHOTOS = [
  { name: 'River at sunrise', id: '1506744038136-46273834b3fb' },
  { name: 'Misty forest', id: '1418065460487-3e41a6c84dc5' },
  { name: 'Quiet beach', id: '1507525428034-b723cf961d3e' },
  { name: 'Clouds over the hills', id: '1470071459604-3b5ec3a7fe05' },
  { name: 'Golden valley', id: '1469474968028-56623f02e42e' },
  { name: 'Snowy mountains', id: '1464822759023-fed622ff2c3b' },
]
export const VIEWS = PHOTOS.map((p) => p.name)
const wrap = (n: number) => ((n % PHOTOS.length) + PHOTOS.length) % PHOTOS.length
const dayNumber = (day: string) => Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000)

/** Which photo a day has. `shift` is how many you went on by hand. */
export const photoOf = (day: string, shift: number) => wrap(dayNumber(day) + shift)
/** The shift that gives a day this photo. */
export const shiftTo = (day: string, name: string) => wrap(VIEWS.indexOf(name) - dayNumber(day))
const address = (photo: number, size: string) => `https://images.unsplash.com/photo-${PHOTOS[wrap(photo)].id}?${size}&fit=crop&q=75&fm=jpg`
export const addressOf = (photo: number) => address(photo, 'w=1179&h=2556')
/** The same picture, tiny. Stretched out, it is only soft color, and it is there at once. */
export const softOf = (photo: number) => address(photo, 'w=90&h=195')
