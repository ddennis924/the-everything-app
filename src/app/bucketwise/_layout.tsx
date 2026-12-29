import { Stack, usePreventZoomTransitionDismissal } from 'expo-router'
import { useBankUpdates } from '../../apps/bucketwise/banks'
import { useSea } from '../../apps/bucketwise/Deep'
import { halfSheet } from '../../kit/nav'
import { Look } from '../../kit/theme'

export { ErrorBoundary } from 'expo-router'

export default function Layout() {
  useBankUpdates()
  usePreventZoomTransitionDismissal() // Pulling down refreshes the page, so it must not also close the app.
  const sea = useSea()
  return (
    <Look.Provider value={sea}>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="goal" options={{ presentation: 'modal' }} />
        <Stack.Screen name="job" options={{ presentation: 'modal' }} />
        <Stack.Screen name="budget" options={{ presentation: 'modal' }} />
        <Stack.Screen name="group" options={{ presentation: 'modal' }} />
        <Stack.Screen name="keys" options={{ presentation: 'modal' }} />
        <Stack.Screen name="expenses" options={halfSheet} />
        <Stack.Screen name="transaction" options={halfSheet} />
      </Stack>
    </Look.Provider>
  )
}
