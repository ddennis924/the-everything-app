import { DarkTheme, DefaultTheme, Stack, ThemeProvider, usePathname } from 'expo-router'
import { addEventListener } from 'expo-linking'
import { useEffect } from 'react'
import { AppState } from 'react-native'
import { note } from '../note'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { useServer } from '../ask/server'
import { useDark, useHexColors } from '../kit/theme'

export { ErrorBoundary } from 'expo-router'

export default function Layout() {
  useServer()
  const path = usePathname()
  useEffect(() => note(`path ${path}`), [path])
  useEffect(() => {
    note('start')
    const a = addEventListener('url', ({ url }) => note(`url ${url.slice(0, 30)}`)), b = AppState.addEventListener('change', (s) => note(`app ${s}`))
    return () => { a.remove(); b.remove() }
  }, [])
  const c = useHexColors()
  const base = useDark() ? DarkTheme : DefaultTheme
  return (
    <ThemeProvider value={{ ...base, colors: { ...base.colors, primary: c.tint, background: c.page, card: c.page, text: c.ink, border: c.line } }}>
      <KeyboardProvider>
        <Stack screenListeners={{ transitionStart: (e: any) => note(`transitionStart ${e.target} ${JSON.stringify(e.data)}`), transitionEnd: (e: any) => note(`transitionEnd ${e.target} ${JSON.stringify(e.data)}`) } as never}>
          <Stack.Screen name="index" options={{ title: 'Everything' }} />
          <Stack.Screen name="bucketwise" options={{ headerShown: false }} />
          <Stack.Screen name="ask" options={{ headerShown: false, presentation: 'modal' }} />
        </Stack>
      </KeyboardProvider>
    </ThemeProvider>
  )
}
