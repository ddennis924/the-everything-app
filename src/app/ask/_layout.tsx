import { Stack } from 'expo-router'

export default function Layout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Ask' }} />
      <Stack.Screen name="copy" options={{ title: 'With the Claude app' }} />
      <Stack.Screen name="settings" options={{ title: 'Ask settings' }} />
      <Stack.Screen name="allowed" options={{ title: 'What apps may use' }} />
      <Stack.Screen name="server" options={{ title: 'Your server' }} />
    </Stack>
  )
}
