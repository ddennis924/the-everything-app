import * as Haptics from 'expo-haptics'
import { Platform } from 'react-native'

const phone = Platform.OS === 'ios'
/** The light tick you feel when you choose something. */
export const tick = () => { if (phone) void Haptics.selectionAsync() }
/** The double tap you feel when something is finished. */
export const done = () => { if (phone) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success) }
/** One firm knock, for something that lands. */
export const thump = () => { if (phone) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy) }
