import type { Front, Picture } from '../../kit/app'
import { today } from '../../kit/date'
import { closeness, dayToAsk, isDue, shortNames, type Data } from './core'
import { alienStamp, faceStamp, moodOf, stamps } from './stamps'

/** The tile in Everything: who is closest, and the question of the day while you haven't answered it. */
export function front(d: Data, at: Date): Front {
  if (!d.friends.length) return { line: 'Add your first friend' }
  const day = today(at), asks = dayToAsk(day, at.getHours()), names = shortNames(d.friends), all = stamps.get()
  const near = d.friends.map((f) => ({ f, close: closeness(f, day) })).sort((a, b) => b.close - a.close).slice(0, 3)
  const pictures = near.flatMap(({ f, close }): Picture[] => {
    const face = all[faceStamp(f.id)], alien = all[alienStamp(f.id, f.color, moodOf(close))]
    return face ? [{ uri: face, round: true }] : alien ? [{ uri: alien }] : []
  })
  return { line: isDue(d, asks) ? `Who did you talk to ${asks === day ? 'today' : 'yesterday'}?` : `Closest: ${near.slice(0, 2).map(({ f }) => names.get(f.id)).join(' and ')}`, ...(pictures.length > 0 && { pictures }) }
}
