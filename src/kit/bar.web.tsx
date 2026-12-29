import { Stack } from 'expo-router'
import type { BarButton } from './bar'
import { TextButton } from './ui'

// Only for checking screens in a browser, which has no native toolbar.
const buttons = (list: BarButton[]) => () =>
  list.flatMap((b): { label: string; onPress?: () => void }[] => (b.disabled ? [] : (b.menu ?? [b]))).map((b) => <TextButton key={b.label} label={b.label} onPress={b.onPress!} />)

export const Bar = ({ left = [], right = [] }: { left?: BarButton[]; right?: BarButton[] }) => <Stack.Screen options={{ headerLeft: buttons(left), headerRight: buttons(right) }} />
