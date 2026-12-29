// Stand-ins for the phone, used only by the tests.
const kept = new Map<string, string>()
export const storage = { get: (key: string) => kept.get(key) ?? null, set: (key: string, value: string) => void kept.set(key, value) }
export const AppState = { currentState: 'active', addEventListener: () => ({ remove() {} }) }
