import { cancelScheduledNotificationAsync, getPermissionsAsync, requestPermissionsAsync, scheduleNotificationAsync, SchedulableTriggerInputTypes } from 'expo-notifications'
import { Platform } from 'react-native'
import { CALLS_MOST, type Call } from './core'

const phone = Platform.OS === 'ios', nameOf = (i: number) => `dawn-call-${i}`

/** Asks iOS once whether Dawn may call you. */
export async function mayCall(): Promise<boolean> {
  if (!phone) return false
  const now = await getPermissionsAsync()
  return now.granted || (now.canAskAgain && (await requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } })).granted)
}

/** One after the other, so an older list never lands on top of a newer one. */
let last: Promise<unknown> = Promise.resolve()
/** Puts these calls in the place of the ones that were waiting. */
export function setCalls(calls: Call[]) {
  if (!phone) return
  last = last.then(async () => {
    for (let i = 0; i < CALLS_MOST; i++) await cancelScheduledNotificationAsync(nameOf(i))
    if (!calls.length || !(await getPermissionsAsync()).granted) return
    for (const [i, c] of calls.entries()) await scheduleNotificationAsync({ identifier: nameOf(i), content: { title: 'Dawn', body: c.body, sound: true, data: { open: '/dawn' } }, trigger: { type: SchedulableTriggerInputTypes.DATE, date: c.at } })
  }).catch((e) => console.warn(e))
}
