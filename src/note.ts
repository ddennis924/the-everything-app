const API = process.env.EXPO_PUBLIC_TEST_CLAUDE
export const note = (what: string) => { if (API) void fetch(`${API}/note?${encodeURIComponent(`${AppState.currentState} ${Date.now() % 1e7} ${what}`)}`).catch(() => {}) }
import { AppState } from 'react-native'
