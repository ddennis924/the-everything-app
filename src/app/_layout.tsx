import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { useServer } from '../ask/server'
import { useDark, useHexColors } from '../kit/theme'

export { ErrorBoundary } from 'expo-router'

export default function Layout() {
  useServer()
  const c = useHexColors()
  const base = useDark() ? DarkTheme : DefaultTheme
  return (
    <ThemeProvider value={{ ...base, colors: { ...base.colors, primary: c.tint, background: c.page, card: c.page, text: c.ink, border: c.line } }}>
      <KeyboardProvider>
        <Stack>
          <Stack.Screen name="index" options={{ title: 'Everything', headerLargeTitleEnabled: true }} />
          <Stack.Screen name="bucketwise" options={{ headerShown: false }} />
          <Stack.Screen name="ask" options={{ headerShown: false, presentation: 'modal' }} />
        </Stack>
      </KeyboardProvider>
    </ThemeProvider>
  )
}
