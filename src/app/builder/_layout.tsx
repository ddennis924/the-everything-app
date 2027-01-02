import { Stack } from 'expo-router'
import { useEffect } from 'react'
import { follow } from '../../apps/builder/github'

export { Trouble as ErrorBoundary } from '../../kit/Trouble'

export default function Layout() {
  // An app you were keeping when you left may be done by now.
  useEffect(() => void follow(), [])
  return (
    <Stack screenOptions={{ headerTransparent: true, headerBackButtonDisplayMode: 'minimal' }}>
      <Stack.Screen name="index" options={{ title: 'Builder' }} />
      <Stack.Screen name="[app]" options={{ title: '' }} />
      <Stack.Screen name="versions" options={{ title: 'Versions', presentation: 'modal' }} />
      <Stack.Screen name="keep" options={{ title: 'Keep', presentation: 'modal' }} />
      <Stack.Screen name="connect" options={{ title: 'Your server', presentation: 'modal' }} />
    </Stack>
  )
}
