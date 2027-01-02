import { Stack } from 'expo-router'

/** The home screen has a bar of its own. In a shared one, its title slides over the app that opens. */
export default function Layout() {
  return (
    <Stack screenOptions={{ headerLargeTitleEnabled: true }}>
      <Stack.Screen name="index" options={{ title: 'Everything' }} />
    </Stack>
  )
}
