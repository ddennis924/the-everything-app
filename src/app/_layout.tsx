import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { apps } from '../apps'
import { useServer } from '../ask/server'
import { useOutside } from '../kit/outside'
import { useDark, useHexColors } from '../kit/theme'
import { useUpdates } from '../kit/updates'

export { ErrorBoundary } from 'expo-router'

export default function Layout() {
  useServer()
  useUpdates()
  useOutside(apps)
  const c = useHexColors()
  const base = useDark() ? DarkTheme : DefaultTheme
  return (
    <ThemeProvider value={{ ...base, colors: { ...base.colors, primary: c.tint, background: c.page, card: c.page, text: c.ink, border: c.line } }}>
      <KeyboardProvider>
        <Stack>
          <Stack.Screen name="index" options={{ title: 'Everything' }} />
          {apps.map((a) => <Stack.Screen key={a.folder} name={a.folder} options={{ headerShown: false }} />)}
          <Stack.Screen name="ask" options={{ headerShown: false, presentation: 'modal' }} />
        </Stack>
      </KeyboardProvider>
    </ThemeProvider>
  )
}
