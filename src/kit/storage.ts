import Storage from 'expo-sqlite/kv-store'

/** Plain storage on the phone. It is included in the phone's own backups. */
export const storage = {
  get: (key: string): string | null => Storage.getItemSync(key),
  set: (key: string, value: string) => Storage.setItemSync(key, value),
}
