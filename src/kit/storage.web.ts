// Only for looking at screens in a browser while working on the app.
export const storage = {
  get: (key: string): string | null => localStorage.getItem(key),
  set: (key: string, value: string) => localStorage.setItem(key, value),
}
