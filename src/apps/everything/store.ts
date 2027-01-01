import { saved } from '../../kit/saved'
import { empty, type Data } from './core'

export const store = saved<Data>('everything', empty)
