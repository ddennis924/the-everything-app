import { Linking } from 'react-native'
import { requireOptionalNativeModule } from 'expo'
import { storage } from './storage'

// Everything iOS asks you about, in one place. It asks once for all of Everything, and only then is there a switch in Settings.
// The native halves are only loaded when they are used.

/** yes and no are what you said. ask: iOS hasn't asked you yet. asked: it did, and doesn't tell what you said. gone: this iPhone doesn't have it. */
export type State = 'yes' | 'no' | 'ask' | 'asked' | 'gone'
interface Door { /** What it is called on the page that asks for everything. */ name: string; for: string; now: () => State | Promise<State>; ask: () => Promise<unknown> }

interface Answer { granted: boolean; canAskAgain: boolean }
const said = ({ granted, canAskAgain }: Answer): State => (granted ? 'yes' : canAskAgain ? 'ask' : 'no')
const expo = (name: string, what: string, now: () => Promise<Answer>, ask: () => Promise<unknown>): Door => ({ name, for: what, now: async () => said(await now()), ask })

const Contacts = () => require('expo-contacts') as typeof import('expo-contacts')
const Calendar = () => require('expo-calendar') as typeof import('expo-calendar')
const Photos = () => require('expo-media-library') as typeof import('expo-media-library')
const Camera = () => (require('expo-camera') as typeof import('expo-camera')).Camera
const Sound = () => require('expo-audio') as typeof import('expo-audio')
const Place = () => require('expo-location') as typeof import('expo-location')
const Steps = () => (require('expo-sensors') as typeof import('expo-sensors')).Pedometer
const News = () => require('expo-notifications') as typeof import('expo-notifications')
const Lock = () => require('expo-local-authentication') as typeof import('expo-local-authentication')

interface Simple { may(): 'yes' | 'no' | 'ask' | 'gone'; ask(): Promise<unknown> }
export const native = <T,>(name: string) => requireOptionalNativeModule<T>(name)
// For what iOS doesn't tell, the phone remembers that it was asked, and the answer if there was one.
const KEY = (what: string) => `doors.${what}`
const remembered = (what: string): State => (storage.get(KEY(what)) as State | null) ?? 'ask'
// Sometimes iOS still says it has something to ask right after you answered: Health does, and Bluetooth where there is none. So having asked counts.
const once = (key: string, door: Door): Door => ({
  ...door,
  now: async () => { const now = await door.now(); return now === 'ask' ? remembered(key) : now },
  ask: async () => { await door.ask(); if ((await door.now()) === 'ask') storage.set(KEY(key), 'asked') },
})
const simple = (module: string, name: string, what: string): Door => ({ name, for: what, now: () => native<Simple>(module)?.may() ?? 'gone', ask: async () => native<Simple>(module)?.ask() })

const silent = (what: string, module: string, name: string, about: string): Door => {
  const ask = async (): Promise<State> => { const now = (await native<{ ask(): Promise<boolean> }>(module)!.ask()) ? 'yes' : 'no'; storage.set(KEY(what), now); return now }
  // iOS never asks twice, so after a no this only finds out whether you changed it in Settings.
  return { name, for: about, ask, now: async () => (!native(module) ? 'gone' : remembered(what) === 'no' ? ask() : remembered(what)) }
}

/** What Health may be asked about. In `reach.ts` each has a name an app can use. */
export const HEALTH = {
  read: ['StepCount', 'DistanceWalkingRunning', 'DistanceCycling', 'FlightsClimbed', 'ActiveEnergyBurned', 'BasalEnergyBurned', 'AppleExerciseTime', 'AppleStandTime', 'HeartRate', 'RestingHeartRate', 'HeartRateVariabilitySDNN', 'OxygenSaturation', 'RespiratoryRate', 'VO2Max', 'BodyMass', 'BodyFatPercentage', 'Height', 'BodyTemperature', 'BloodGlucose', 'BloodPressureSystolic', 'BloodPressureDiastolic', 'DietaryWater', 'DietaryCaffeine', 'DietaryEnergyConsumed', 'DietaryProtein', 'DietaryCarbohydrates', 'DietaryFatTotal', 'DietarySugar', 'TimeInDaylight'].map((x) => `HKQuantityTypeIdentifier${x}`),
  write: ['DietaryWater', 'DietaryCaffeine', 'DietaryEnergyConsumed', 'DietaryProtein', 'DietaryCarbohydrates', 'DietaryFatTotal', 'DietarySugar', 'BodyMass', 'BodyFatPercentage', 'Height', 'BodyTemperature', 'BloodGlucose'].map((x) => `HKQuantityTypeIdentifier${x}`),
  stretches: ['HKCategoryTypeIdentifierSleepAnalysis', 'HKCategoryTypeIdentifierMindfulSession'],
}
interface Health { has(): boolean; asks(read: string[], write: string[]): Promise<boolean>; ask(read: string[], write: string[]): Promise<void> }
const healthLists = (): [string[], string[]] => [[...HEALTH.read, ...HEALTH.stretches, 'workouts'], [...HEALTH.write, HEALTH.stretches[1]]]

export const DOORS = {
  'microphone': expo('Microphone', 'Talking instead of typing', () => Sound().getRecordingPermissionsAsync(), () => Sound().requestRecordingPermissionsAsync()),
  'notifications': expo('Notifications', 'Reminders', () => News().getPermissionsAsync(), () => News().requestPermissionsAsync({ ios: { allowAlert: true, allowBadge: true, allowSound: true } })),
  'camera': expo('Camera', 'Photos and codes', () => Camera().getCameraPermissionsAsync(), () => Camera().requestCameraPermissionsAsync()),
  'photos': expo('Photos', 'Showing and saving pictures', () => Photos().getPermissionsAsync(), () => Photos().requestPermissionsAsync()),
  'save photos': expo('Save photos', 'Saving pictures', () => Photos().getPermissionsAsync(true), () => Photos().requestPermissionsAsync(true)),
  'contacts': expo('Contacts', 'The people you know', () => Contacts().getPermissionsAsync(), () => Contacts().requestPermissionsAsync()),
  'calendar': expo('Calendar', 'Your plans', () => Calendar().getCalendarPermissions(), () => Calendar().requestCalendarPermissions()),
  'reminders': expo('Reminders', 'Your lists', () => Calendar().getRemindersPermissions(), () => Calendar().requestRemindersPermissions()),
  'location': expo('Location', 'What is around you', () => Place().getForegroundPermissionsAsync(), () => Place().requestForegroundPermissionsAsync()),
  'location always': expo('Location in the background', 'Noticing that you arrive or leave', () => Place().getBackgroundPermissionsAsync(), async () => { if ((await Place().getForegroundPermissionsAsync()).granted) await Place().requestBackgroundPermissionsAsync() }),
  'motion': { name: 'Motion and steps', for: 'Steps, tilting and shaking', now: async () => ((await Steps().isAvailableAsync()) ? said(await Steps().getPermissionsAsync()) : 'gone'), ask: () => Steps().requestPermissionsAsync() },
  // Named after how much there is to ask, so more of it later is asked for again.
  'health': once(`health.${HEALTH.read.length + HEALTH.write.length + HEALTH.stretches.length}`, {
    name: 'Health', for: 'Steps, sleep, workouts and more',
    now: async () => { const h = native<Health>('ReachHealth'); return !h?.has() ? 'gone' : (await h.asks(...healthLists())) ? 'ask' : 'asked' },
    ask: async () => native<Health>('ReachHealth')?.ask(...healthLists()),
  }),
  'bluetooth': once('bluetooth', simple('ReachBluetooth', 'Bluetooth', 'Scales, straps and other small devices')),
  'wifi': silent('wifi', 'ReachNearby', 'Devices on your Wi-Fi', 'Speakers and lamps'),
  'home': silent('home', 'ReachHome', 'Apple Home', 'Lamps, plugs and scenes'),
  'music': simple('ReachMusic', 'Music', 'Your library, and playing it'),
  'alarms': simple('ReachAlarms', 'Alarms', 'Ringing in silent mode'),
  // Last, because iOS asks by looking at you right away.
  'face': {
    name: 'Face ID', for: 'Checking that it is you',
    now: async () => ((await Lock().isEnrolledAsync()) ? remembered('face') : 'gone'),
    ask: async () => { const r = await Lock().authenticateAsync({ promptMessage: 'Try Face ID', disableDeviceFallback: true }); storage.set(KEY('face'), r.success ? 'yes' : 'asked') },
  },
} satisfies Record<string, Door>
export type Place = keyof typeof DOORS
/** The ones the page shows. Seeing your photos includes saving them. */
export const PLACES = (Object.keys(DOORS) as Place[]).filter((p) => p !== 'save photos')

export const stateOf = async (what: Place): Promise<State> => { try { return await DOORS[what].now() } catch { return 'gone' } }
/** Opens this app's page in Settings, where a no can become a yes. */
export const openSettings = () => Linking.openSettings()
/** Whether an app may use this now. Asks when iOS hasn't yet. */
export async function may(what: Place): Promise<boolean> {
  let now = await DOORS[what].now()
  if (now === 'ask') { await DOORS[what].ask(); now = await DOORS[what].now() }
  return now === 'yes' || now === 'asked'
}
/** Lets iOS ask about everything it hasn't yet, one after the other. `tell` hears where it is. */
export async function askAll(tell: (what: Place) => void) {
  for (const what of PLACES) {
    if ((await stateOf(what)) !== 'ask') continue
    tell(what)
    // One that never answers doesn't keep the others waiting.
    await Promise.race([DOORS[what].ask().catch(() => {}), new Promise((r) => setTimeout(r, 90_000))])
  }
}
