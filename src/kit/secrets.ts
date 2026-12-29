import * as SecureStore from 'expo-secure-store'

/** The iPhone's Keychain. Use it for keys and passwords, never plain storage. */
export const secrets = {
  get: (key: string): string | null => SecureStore.getItem(key),
  set: (key: string, value: string) => SecureStore.setItem(key, value),
  remove: (key: string) => SecureStore.deleteItemAsync(key),
}
