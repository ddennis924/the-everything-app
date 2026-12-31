import { createStore } from '../../kit/store'

/** What you typed and added and didn't send yet, for each app. Closing the chat doesn't lose it. */
export interface Unsent { text: string; /** In base64. */ photos: string[]; plan: boolean }
const NONE: Unsent = { text: '', photos: [], plan: false }
/** How many pictures go along at once. */
export const MOST = 4

export const unsent = createStore<Record<string, Unsent>>({})
/** The app whose box you type in next, once it is in sight. */
export const typeNext = createStore<string | null>(null)
export const unsentFor = (all: Record<string, Unsent>, of: string) => all[of] ?? NONE
export const change = (of: string, how: Partial<Unsent> | ((u: Unsent) => Partial<Unsent>)) => unsent.set((all) => { const u = unsentFor(all, of); return { ...all, [of]: { ...u, ...(typeof how === 'function' ? how(u) : how) } } })
/** Puts words and pictures back in the box, after what is there now. */
export const putBack = (of: string, text: string, { photos = [], plan = false }: { photos?: string[]; plan?: boolean } = {}) => change(of, (u) => ({ text: [u.text, text].filter((t) => t.trim()).join('\n'), photos: [...u.photos, ...photos].slice(0, MOST), plan: u.plan || plan }))
/** Sends it, and empties the box only when it went. */
export function post(of: string, send: (text: string, more: { photos: string[]; plan: boolean }) => boolean): boolean {
  const { text, photos, plan } = unsentFor(unsent.get(), of)
  if ((!text.trim() && !photos.length) || !send(text.trim(), { photos, plan })) return false
  change(of, NONE)
  return true
}
