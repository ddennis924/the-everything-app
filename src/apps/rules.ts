import type { AppRules } from '../kit/actions'
import { rules as bingo } from './bingo/ai'
import { rules as bucketwise } from './bucketwise/ai'
import { rules as builder } from './builder/ai'
import { rules as newsfeed } from './newsfeed/ai'
import { rules as replies } from './replies/ai'

/** What an AI can see and change in every app. It has nothing from the phone in it, so the server and the tools can use it. */
export const rules: Record<string, AppRules> = { Bucketwise: bucketwise, Bingo: bingo, Newsfeed: newsfeed, Replies: replies, Builder: builder }
