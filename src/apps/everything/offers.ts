import type { Offers } from '../../kit/offering'
import type { Data } from './core'

/** What other apps may use. Everyone in Everything can see it. */
export const offers: Offers<Data> = {
  yesterday: {
    about: 'Everyone on the map as a face to tap, to say who you were in touch with yesterday and how. It counts right away. It has no title, so ask the question above it. Done with the button at its end, which says "nobody" or how many.',
    show: () => (require('./Yesterday') as typeof import('./Yesterday')).default,
  },
}
