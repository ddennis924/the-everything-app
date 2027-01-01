import type { App } from './app'
import type { Widgets } from './widgets'

// A browser has no Home Screen.
export const useWidgets = (_apps: App[]) => {}
export const showDraft = (_folder: string, _name: string, _widgets: Widgets, _data: unknown) => {}
export const hideDraft = (_folder: string) => {}
