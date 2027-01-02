import type { AppRules } from '../kit/actions'
import { rules as bucketwise } from './bucketwise/ai'
import { rules as builder } from './builder/ai'
import { rules as everything } from './everything/ai'
import { rules as dawn } from './dawn/ai'

/** What an AI can see and change in every app. It has nothing from the phone in it, so the server and the tools can use it. */
export const rules: Record<string, AppRules> = { Bucketwise: bucketwise, Builder: builder, Orbit: everything, Dawn: dawn }
