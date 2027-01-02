import * as Intents from 'expo-app-intents'
import * as Notifications from 'expo-notifications'
import { router, type Href } from 'expo-router'
import { useEffect } from 'react'
import { AppState } from 'react-native'
import type { App } from './app'
import { AHEAD, timesOf } from './remind'
import { createStore } from './store'

// What reaches an app from outside its own screens: things the Shortcuts app passes on, and one reminder a day.
// app-intents/SendToApp.swift is the other half. It works while the app is closed, from the list that `tell` keeps.

/** Whether iOS lets the app remind you. Null until you have been asked. */
export const mayRemind = createStore<boolean | null>(null)
export async function askToRemind() {
  const now = await Notifications.getPermissionsAsync()
  const { granted, canAskAgain } = now.granted || !now.canAskAgain ? now : await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } })
  mayRemind.set(() => (granted ? true : canAskAgain ? null : false))
  return granted
}

/** One after the other, so an older list never lands on top of a newer one. */
let last: Promise<unknown> = Promise.resolve()
const inTurn = (work: () => Promise<unknown>) => (last = last.then(work).catch((e) => console.warn(e)))

const dailyOf = (a: App) => a.remind?.(a.store.get()) ?? null

/** Tells iOS which apps take something, what each leaves out, and when to remind you of it. */
const tell = (apps: App[]) => inTurn(() => Intents.setEntityCatalogAsync('app', apps.filter((a) => a.takes).map((a) => {
  const daily = dailyOf(a)
  return { id: a.folder, title: a.name, metadata: { skip: a.takes!.skip(a.store.get()), open: String(a.open), ...(daily?.arrived && { hour: String(daily.hour), arrived: daily.arrived }) } }
})))

/** Gives each app what came for it. It is saved before it is taken off the list, so nothing gets lost in between. */
const collect = (apps: App[]) => inTurn(async () => {
  for (const { id, name, params, createdAt } of await Intents.getPendingInvocationsAsync()) {
    const app = name === 'arrived' && apps.find((a) => a.folder === params.app)
    if (app && app.takes) app.store.set(app.takes.add({ title: String(params.title ?? ''), details: String(params.details ?? ''), source: String(params.source ?? ''), at: createdAt }))
    await Intents.removePendingInvocationAsync(id)
  }
})

const remind = (a: App) => inTurn(async () => {
  const daily = dailyOf(a), identifier = `daily-${a.folder}`
  for (const id of [identifier, ...Array.from({ length: AHEAD }, (_, i) => `${identifier}-${i}`)]) await Notifications.cancelScheduledNotificationAsync(id)
  if (!daily?.body || !(await askToRemind())) return
  const content = { title: a.name, body: daily.body, data: { open: String(a.open) } }, { DAILY, DATE } = Notifications.SchedulableTriggerInputTypes
  if (daily.done === undefined) await Notifications.scheduleNotificationAsync({ identifier, content, trigger: { type: DAILY, hour: daily.hour, minute: 0 } })
  // iOS can't skip one day of a reminder that repeats.
  else for (const [i, date] of timesOf(daily.hour, daily.done, new Date()).entries()) await Notifications.scheduleNotificationAsync({ identifier: `${identifier}-${i}`, content, trigger: { type: DATE, date } })
})

/** Keeps all of it going. The wrapper calls it once. */
export function useOutside(apps: App[]) {
  const tapped = Notifications.useLastNotificationResponse()
  const open = tapped?.notification.request.content.data?.open
  useEffect(() => {
    if (typeof open !== 'string' || !open.startsWith('/')) return
    router.navigate(open as Href)
    void Notifications.clearLastNotificationResponseAsync()
  }, [open])
  useEffect(() => {
    void Notifications.getPermissionsAsync().then((p) => mayRemind.set(() => (p.granted ? true : p.canAskAgain ? null : false)))
    void collect(apps)
    void tell(apps)
    const stops = apps.filter((a) => a.remind || a.takes).map((a) => {
      let was = JSON.stringify(dailyOf(a))
      if (a.remind) void remind(a)
      return a.store.subscribe(() => {
        if (a.takes) void tell(apps)
        const now = JSON.stringify(dailyOf(a))
        if (now === was) return
        was = now
        void remind(a)
      })
    })
    const live = Intents.addAppIntentListener(() => void collect(apps))
    const back = AppState.addEventListener('change', (state) => { if (state === 'active') void collect(apps) })
    return () => {
      live.remove()
      back.remove()
      for (const stop of stops) stop()
    }
  }, [apps])
}
