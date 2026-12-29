import type { AppAI, Copied } from '../kit/actions'
import { rules as bucketwise } from './bucketwise/ai'
import { store } from './bucketwise/store'
import type { Data } from './bucketwise/core/types'

const bucketwiseCopy: Copied<Data> = {
  store,
  apart: ['transactions'],
  leaveOut: ['pending'], // A half-finished bank sign-in is only good on this phone.
  fresh: (d) => d.example || !(d.items.length || d.goals.length || d.profile.jobs.length || Object.keys(d.budgets).length),
  example: (d) => d.example,
}

/** Every app you can ask about, and the changes it allows. Add a line here for a new one. */
export const askable: Record<string, AppAI & Copied> = { Bucketwise: { ...bucketwise, ...bucketwiseCopy } }
