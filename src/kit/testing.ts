// Stand-ins for the phone, used only by the tests.
/** Outlives a reload of the code, the way a phone's storage outlives the app. */
const kept = ((globalThis as { kept?: Map<string, string> }).kept ??= new Map<string, string>())
export const storage = { get: (key: string) => kept.get(key) ?? null, set: (key: string, value: string) => void kept.set(key, value) }
const hidden = new Map<string, string>()
export const secrets = { get: (key: string) => hidden.get(key) ?? null, set: (key: string, value: string) => void hidden.set(key, value), remove: async (key: string) => void hidden.delete(key) }
export const tick = () => {}
export const done = () => {}
export const thump = () => {}
export const CryptoDigestAlgorithm = { SHA256: 'SHA-256' }
export const getRandomBytes = (n: number) => crypto.getRandomValues(new Uint8Array(n))
export const digestStringAsync = async (_how: string, text: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, '0')).join('')
export const AppState = { currentState: 'active', addEventListener: () => ({ remove() {} }) }
export const ears = { allowed: async () => true, start: async () => {}, settle: async () => {}, tidy: async () => '', stop() {} }
export const showDraft = () => {}
export const hideDraft = () => {}
