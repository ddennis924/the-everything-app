import { Stack, usePreventZoomTransitionDismissal } from 'expo-router'
import { useBankUpdates } from '../../apps/bucketwise/banks'
import { halfSheet } from '../../kit/nav'

export { ErrorBoundary } from 'expo-router'

export default function Layout() {
  useBankUpdates()
  usePreventZoomTransitionDismissal() // Pulling down refreshes the page, so it must not also close the app.
  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="goal" options={{ presentation: 'modal' }} />
      <Stack.Screen name="job" options={{ presentation: 'modal' }} />
      <Stack.Screen name="budget" options={{ presentation: 'modal' }} />
      <Stack.Screen name="line" options={{ presentation: 'modal' }} />
      <Stack.Screen name="keys" options={{ presentation: 'modal' }} />
      <Stack.Screen name="expenses" options={halfSheet} />
      <Stack.Screen name="transaction" options={halfSheet} />
    </Stack>
  )
}
