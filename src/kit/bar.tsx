import { Stack } from 'expo-router'
import type { SFSymbol } from 'sf-symbols-typescript'

export interface BarButton {
  icon: SFSymbol
  label: string
  onPress?: () => void
  /** The one main action of the screen. It gets the colored glass. */
  main?: boolean
  disabled?: boolean
  /** Opens these choices instead of doing something straight away. */
  menu?: { icon: SFSymbol; label: string; onPress: () => void }[]
}

const button = (b: BarButton) =>
  b.menu ? (
    <Stack.Toolbar.Menu key={b.label} icon={b.icon} accessibilityLabel={b.label} disabled={b.disabled}>
      {b.menu.map((m) => (
        <Stack.Toolbar.MenuAction key={m.label} icon={m.icon} onPress={m.onPress}>
          {m.label}
        </Stack.Toolbar.MenuAction>
      ))}
    </Stack.Toolbar.Menu>
  ) : (
    <Stack.Toolbar.Button key={b.label} icon={b.icon} accessibilityLabel={b.label} disabled={b.disabled} variant={b.main ? 'prominent' : 'plain'} onPress={b.onPress} />
  )

/** The buttons at the top of a screen. iOS draws them as Liquid Glass. */
export function Bar({ left = [], right = [] }: { left?: BarButton[]; right?: BarButton[] }) {
  return (
    <>
      <Stack.Toolbar placement="left">{left.map(button)}</Stack.Toolbar>
      <Stack.Toolbar placement="right">{right.map(button)}</Stack.Toolbar>
    </>
  )
}
