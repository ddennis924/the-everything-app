import * as SecureStore from 'expo-secure-store'

/** The iPhone's Keychain. Use it for keys and passwords, never plain storage. */
export const secrets = {
  get: (key: string): string | null => SecureStore.getItem(key) || null,
  set: (key: string, value: string) => SecureStore.setItem(key, value),
  /** Empties it instead of deleting it. That happens at once, and it throws when it can't, so nobody waits for a key that is still there. */
  remove: (key: string) => {
    if (SecureStore.getItem(key)) SecureStore.setItem(key, '')
  },
}
