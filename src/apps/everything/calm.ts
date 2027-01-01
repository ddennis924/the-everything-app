import { Easing, SlideInDown, SlideInUp } from 'react-native-reanimated'

// How everything here moves: it slows down and stops. No springs and nothing that overshoots, because that makes people motion sick.

const easing = Easing.out(Easing.cubic)
export const CALM = { duration: 450, easing }
export const QUICK = { duration: 180, easing }
export const fromBelow = () => SlideInDown.duration(280).easing(easing)
export const fromAbove = () => SlideInUp.duration(280).easing(easing)
