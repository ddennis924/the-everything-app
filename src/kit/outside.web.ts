import type { App } from './app'
import { createStore } from './store'

// A browser has no Shortcuts app and no reminders.
export const mayRemind = createStore<boolean | null>(null)
export const askToRemind = async () => false
export const useOutside = (_apps: App[]) => {}
