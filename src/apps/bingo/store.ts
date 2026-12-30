import { saved } from '../../kit/saved'
import { emptyData } from './core/card'

/** Everything Bingo remembers. */
export const store = saved('bingo', emptyData())
