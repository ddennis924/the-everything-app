import { saved } from '../../kit/saved'
import { emptyData, type Data } from './core'

/** Everything Replies remembers. It stays on this phone. */
export const store = saved<Data>('replies', emptyData())
