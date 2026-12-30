import * as Updates from 'expo-updates'
import { useEffect } from 'react'
import { AppState } from 'react-native'

// New code reaches the phone without TestFlight. iOS opens the app with the newest code it already has and fetches newer
// code meanwhile, which then runs the next time the app starts. If new code doesn't start, the version before it does.

/** The simulator test has to run the code it was given, not something newer. */
const on = Updates.isEnabled && !process.env.EXPO_PUBLIC_TEST_CLAUDE
const LOOK = 5 * 60_000, AWAY = 30 * 60_000

/** Fetches newer code if there is any. True when it is ready to run. */
export async function fetchNewest(): Promise<boolean> {
  if (!on || !(await Updates.checkForUpdateAsync()).isAvailable) return false
  return (await Updates.fetchUpdateAsync()).isNew
}
/** Starts the app again with the newest code it has. Everything saved stays, but open screens close. */
export const startNewest = () => Updates.reloadAsync()

/** Which version is running, for people. */
export const version = {
  at: Updates.isEmbeddedLaunch ? null : Updates.createdAt,
  /** Newer code didn't start, so the phone went back. */ wentBack: Updates.isEmergencyLaunch,
}

/** Keeps the app new while it stays open for days. It only starts again after you have been away for a while, never while you use it. */
export function useUpdates() {
  const { isUpdatePending: ready } = Updates.useUpdates()
  useEffect(() => {
    if (!on) return
    let left = Date.now(), looked = Date.now()
    const sub = AppState.addEventListener('change', (state) => {
      const now = Date.now()
      if (state === 'background') left = now
      if (state !== 'active') return
      if (ready && now - left > AWAY) return void startNewest().catch(() => {})
      if (now - looked < LOOK) return
      looked = now
      // Without internet there is nothing to do: it looks again the next time.
      void fetchNewest().catch(() => {})
    })
    return () => sub.remove()
  }, [ready])
}
