import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { apps } from '../apps'
import { useServer } from '../ask/server'
import { useDictation } from '../kit/dictate'
import { useWidgets } from '../kit/onHome'
import { useOutside } from '../kit/outside'
import { useDark, useHexColors } from '../kit/theme'
import { useUpdates } from '../kit/updates'

export { ErrorBoundary } from 'expo-router'

export default function Layout() {
  useServer()
  useUpdates()
  useOutside(apps)
  useWidgets(apps)
  useDictation()
  const c = useHexColors()
  const base = useDark() ? DarkTheme : DefaultTheme
  return (
    <ThemeProvider value={{ ...base, colors: { ...base.colors, primary: c.tint, background: c.page, card: c.page, text: c.ink, border: c.line } }}>
      <KeyboardProvider>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(home)" />
          {apps.map((a) => <Stack.Screen key={a.folder} name={a.folder} />)}
          <Stack.Screen name="ask" options={{ presentation: 'modal' }} />
        </Stack>
      </KeyboardProvider>
    </ThemeProvider>
  )
}
