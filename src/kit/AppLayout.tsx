import { Stack } from 'expo-router'

/** The frame around an app whose pages are all in one `Page.tsx`: a clear glass bar, and nothing else. */
export const AppLayout = () => (
  <Stack screenOptions={{ headerTransparent: true, headerBackButtonDisplayMode: 'minimal' }}>
    <Stack.Screen name="index" options={{ title: '' }} />
  </Stack>
)
