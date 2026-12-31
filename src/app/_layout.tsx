import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router'
import { View } from 'react-native'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { apps } from '../apps'
import { useServer } from '../ask/server'
import { useOutside } from '../kit/outside'
import { useDark, useHexColors } from '../kit/theme'
import { useUpdates } from '../kit/updates'

export { ErrorBoundary } from 'expo-router'

const said = (what: string, e: { nativeEvent: { pageX: number; pageY: number } }) => console.error(`TOUCH ${what} ${Math.round(e.nativeEvent.pageX)},${Math.round(e.nativeEvent.pageY)}`)

export default function Layout() {
  useServer()
  useUpdates()
  useOutside(apps)
  const c = useHexColors()
  const base = useDark() ? DarkTheme : DefaultTheme
  return (
    <ThemeProvider value={{ ...base, colors: { ...base.colors, primary: c.tint, background: c.page, card: c.page, text: c.ink, border: c.line } }}>
      <KeyboardProvider>
        <View style={{ flex: 1 }} collapsable={false} onTouchStart={(e) => said('start', e)} onTouchEnd={(e) => said('end', e)} onTouchCancel={(e) => said('cancel', e)}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(home)" />
          {apps.map((a) => <Stack.Screen key={a.folder} name={a.folder} />)}
          <Stack.Screen name="ask" options={{ presentation: 'modal' }} />
        </Stack>
        </View>
      </KeyboardProvider>
    </ThemeProvider>
  )
}
