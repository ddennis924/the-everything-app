import type { Apps } from '../kit/actions'
import { rules as bucketwise } from './bucketwise/ai'
import { store } from './bucketwise/store'

/** Every app you can ask about, and the changes it allows. Add a line here for a new one. */
export const askable: Apps = { Bucketwise: { ...bucketwise, store } }
