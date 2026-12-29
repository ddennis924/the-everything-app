// Only for looking at screens in a browser while working on the app. Nothing is kept.
const kept = new Map<string, string>()
export const secrets = {
  get: (key: string): string | null => kept.get(key) ?? null,
  set: (key: string, value: string) => void kept.set(key, value),
  remove: async (key: string) => void kept.delete(key),
}
