import { apps } from '../apps'
import type { AppAI } from '../kit/actions'
import type { Store } from '../kit/store'
import { everything } from './own'

/** Everything you can ask about: each app, and the settings around them. */
export const askable: Record<string, AppAI & { store: Store<any> }> = { ...Object.fromEntries(apps.map((a) => [a.name, a])), Everything: everything }
