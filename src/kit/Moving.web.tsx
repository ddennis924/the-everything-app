import Animated from 'react-native-reanimated'
import type { MovingProps } from './Moving'

export function Moving({ loop, style, ...rest }: MovingProps) {
  const css = loop && { animationName: loop.frames, animationDuration: loop.ms, animationDelay: loop.delay, animationIterationCount: 'infinite', animationTimingFunction: loop.ease }
  return <Animated.View {...rest} style={[style, css as object]} />
}
