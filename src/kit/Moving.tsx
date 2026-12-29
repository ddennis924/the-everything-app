import { requireNativeView } from 'expo'
import type { ReactNode } from 'react'
import { StyleSheet, type StyleProp, type ViewProps, type ViewStyle } from 'react-native'
import { steps, type Loop } from './moves'

export interface MovingProps { style?: StyleProp<ViewStyle>; /** Leave it out to stand still, as in `style`. */ loop?: Loop | false; children?: ReactNode; pointerEvents?: ViewProps['pointerEvents'] }

const Native = requireNativeView<ViewProps & { steps?: number[][]; ms?: number; wait?: number; ease?: string; hinge?: number }>('Moving')

/** Repeats a movement forever. iOS draws it by itself, so the app can sleep and taps never wait for it. */
export function Moving({ loop, style, ...rest }: MovingProps) {
  const origin = StyleSheet.flatten(style)?.transformOrigin
  const hinge = origin === 'bottom' ? 1 : origin === 'top' ? -1 : 0
  return <Native {...rest} style={style} hinge={hinge} {...(loop ? { steps: steps(loop.frames), ms: loop.ms, wait: loop.delay, ease: loop.ease } : { steps: [], ms: 0 })} />
}
