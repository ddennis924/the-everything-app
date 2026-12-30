import { isLiquidGlassAvailable } from 'expo-glass-effect'
import { Stack, router, useSegments, type NativeStackNavigationOptions } from 'expo-router'
import { alone, changeIt, openable } from './app'
import { Bar, type BarButton } from './bar'
import { useStore } from './store'

/** Gives a tab its own title in the glass bar. `large` is for a tab with no big number of its own. */
export function TabStack({ title, large = false }: { title: string; large?: boolean }) {
  return (
    <Stack screenOptions={{ headerLargeTitleEnabled: large, headerBackButtonDisplayMode: 'minimal' }}>
      <Stack.Screen name="index" options={{ title }} />
    </Stack>
  )
}

/** Opens Ask over the page you're on. */
export const openAsk = () => router.push('/ask')

/** The top buttons of a tab: all your apps on the left, unless this one is on its own, and the tab's own on the right. */
export const TabBar = ({ right }: { right?: BarButton[] }) => <Bar left={alone ? [] : [{ icon: 'square.grid.2x2', label: 'All apps', onPress: () => router.dismissTo('/') }]} right={right} />

/** The bar of an app that is all in one page. */
export function AppBar() {
  const [folder] = useSegments() as string[], to = useStore(changeIt), can = useStore(openable).includes(folder)
  return <TabBar right={[...(to && can ? [{ icon: 'wand.and.sparkles' as const, label: 'Change this app', onPress: () => router.push(to(folder)) }] : []), { icon: 'bubble.left', label: 'Ask', onPress: openAsk }]} />
}

/** For a short sheet that leaves the screen behind it in view. iOS makes it glass until you pull it to full height. */
export const halfSheet: NativeStackNavigationOptions = {
  presentation: 'formSheet',
  sheetAllowedDetents: [0.6, 1],
  sheetGrabberVisible: true,
  ...(isLiquidGlassAvailable() && { contentStyle: { backgroundColor: 'transparent' } }),
}

export const closeSheet = () => (router.canGoBack() ? router.back() : router.replace('/'))
/** The close and save buttons of a sheet. Leave out `onSave` for a close button alone. */
export function SheetHeader({ title, busy, onSave }: { title: string; busy?: boolean; onSave?: () => void }) {
  return (
    <>
      <Stack.Screen options={{ title }} />
      <Bar left={[{ icon: 'xmark', label: onSave ? 'Cancel' : 'Close', onPress: closeSheet }]} right={onSave && [{ icon: 'checkmark', label: 'Save', main: true, disabled: busy, onPress: onSave }]} />
    </>
  )
}
