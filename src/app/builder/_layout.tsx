import { Stack } from 'expo-router'

export { Trouble as ErrorBoundary } from '../../kit/Trouble'

export default function Layout() {
  return (
    <Stack screenOptions={{ headerTransparent: true, headerBackButtonDisplayMode: 'minimal' }}>
      <Stack.Screen name="index" options={{ title: 'Builder' }} />
      <Stack.Screen name="[app]" options={{ title: '' }} />
      <Stack.Screen name="versions" options={{ title: 'Versions', presentation: 'modal' }} />
      <Stack.Screen name="keep" options={{ title: 'Keep', presentation: 'modal' }} />
      <Stack.Screen name="voice" options={{ title: 'Voice', presentation: 'modal' }} />
      <Stack.Screen name="connect" options={{ title: 'Your server', presentation: 'modal' }} />
    </Stack>
  )
}
