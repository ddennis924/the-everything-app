import { HEALTH, may, native } from './doors'

// What is around your iPhone: Health, Bluetooth, devices on your Wi-Fi, Apple Home, your music, tags and alarms. For any app.
// As in `personal.ts`, iOS asks the first time, a no gives null or false, and nothing here deletes what others put there.
// Times are as `Date.now()` gives them.

const part = <T,>(name: string) => {
  const m = native<T>(name)
  if (!m) throw new Error('Get the newest Everything in TestFlight for this.')
  return m
}

// Health -----------------------------------------------------------------------------------------------------------

interface HealthPart {
  totals(kind: string, unit: string, sums: boolean, hours: boolean, from: number, to: number): Promise<Measured[]>
  newest(kind: string, unit: string, count: number): Promise<Measured[]>
  stretches(kind: string, from: number, to: number): Promise<{ from: number; to: number; value: number; source: string }[]>
  workouts(from: number, to: number): Promise<{ from: number; to: number; kind: number; minutes: number; energy: number; meters: number }[]>
  add(kind: string, unit: string, value: number, at: number): Promise<void>
  addStretch(kind: string, value: number, from: number, to: number): Promise<void>
}
const Health = () => part<HealthPart>('ReachHealth')
/** What Health keeps, each in the unit that is given. */
export const MEASURES = {
  steps: ['StepCount', 'count', true], distance: ['DistanceWalkingRunning', 'm', true], cycling: ['DistanceCycling', 'm', true], floors: ['FlightsClimbed', 'count', true],
  activeEnergy: ['ActiveEnergyBurned', 'kcal', true], restingEnergy: ['BasalEnergyBurned', 'kcal', true], exercise: ['AppleExerciseTime', 'min', true], standing: ['AppleStandTime', 'min', true], daylight: ['TimeInDaylight', 'min', true],
  heartRate: ['HeartRate', 'count/min', false], restingHeartRate: ['RestingHeartRate', 'count/min', false], heartVariability: ['HeartRateVariabilitySDNN', 'ms', false], oxygen: ['OxygenSaturation', '%', false], breaths: ['RespiratoryRate', 'count/min', false], fitness: ['VO2Max', 'ml/kg*min', false],
  weight: ['BodyMass', 'kg', false], bodyFat: ['BodyFatPercentage', '%', false], height: ['Height', 'cm', false], temperature: ['BodyTemperature', 'degC', false], glucose: ['BloodGlucose', 'mg/dL', false], systolic: ['BloodPressureSystolic', 'mmHg', false], diastolic: ['BloodPressureDiastolic', 'mmHg', false],
  water: ['DietaryWater', 'mL', true], caffeine: ['DietaryCaffeine', 'mg', true], eaten: ['DietaryEnergyConsumed', 'kcal', true], protein: ['DietaryProtein', 'g', true], carbs: ['DietaryCarbohydrates', 'g', true], fat: ['DietaryFatTotal', 'g', true], sugar: ['DietarySugar', 'g', true],
} as const
export type Measure = keyof typeof MEASURES
export interface Measured { at: number; value: number }
const known = (what: Measure) => {
  const m = Object.hasOwn(MEASURES, what) && MEASURES[what]
  if (!m) throw new Error(`Health has no ${String(what)} here.`)
  return [`HKQuantityTypeIdentifier${m[0]}`, m[1], m[2]] as const
}
// Health counts a percentage as a part of 1.
const shown = (what: Measure) => (r: Measured) => (MEASURES[what][1] === '%' ? { ...r, value: r.value * 100 } : r)

/** One number for each day, or each hour: the sum for what adds up, such as steps, and the average for the rest. Days without anything are left out. iOS never says that you said no: it then looks as if there is nothing. */
export async function measured(what: Measure, from: number, to: number, by: 'day' | 'hour' = 'day'): Promise<Measured[] | null> {
  const [kind, unit, sums] = known(what)
  return (await may('health')) ? (await Health().totals(kind, unit, sums, by === 'hour', from, to)).map(shown(what)) : null
}
/** The newest measurements themselves, such as the last time you stood on a scale. */
export async function newest(what: Measure, count = 1): Promise<Measured[] | null> {
  const [kind, unit] = known(what)
  return (await may('health')) ? (await Health().newest(kind, unit, Math.min(count, 1000))).map(shown(what)) : null
}
const ASLEEP = ['in bed', 'asleep', 'awake', 'core', 'deep', 'rem'] as const
export interface Sleep { from: number; to: number; kind: (typeof ASLEEP)[number]; /** The device or app that noticed. Two can cover the same night. */ source: string }
export const sleep = async (from: number, to: number): Promise<Sleep[] | null> =>
  (await may('health')) ? (await Health().stretches(HEALTH.stretches[0], from, to)).map(({ value, ...s }) => ({ ...s, kind: ASLEEP[value] ?? 'asleep' })) : null
const SPORTS: Record<number, string> = { 13: 'cycling', 16: 'elliptical', 20: 'strength', 24: 'hiking', 35: 'rowing', 37: 'running', 46: 'swimming', 48: 'tennis', 50: 'strength', 52: 'walking', 57: 'yoga', 59: 'core', 63: 'intervals', 66: 'pilates' }
export interface Workout { from: number; to: number; kind: string; minutes: number; /** In kcal. */ energy: number; meters: number }
export const workouts = async (from: number, to: number): Promise<Workout[] | null> =>
  (await may('health')) ? (await Health().workouts(from, to)).map((w) => ({ ...w, kind: SPORTS[w.kind] ?? 'other' })) : null
/** Adds a measurement, such as a glass of water. Only for what you eat, drink or measure yourself. */
export async function addMeasure(what: Measure, value: number, at = Date.now()): Promise<boolean> {
  const [kind, unit] = known(what)
  if (!HEALTH.write.includes(kind)) throw new Error(`An app can't add ${what} to Health.`)
  if (!Number.isFinite(value) || value < 0) throw new Error('That is no number Health can keep.')
  if (!(await may('health'))) return false
  await Health().add(kind, unit, unit === '%' ? value / 100 : value, at)
  return true
}
export async function addMindful(from: number, to: number): Promise<boolean> {
  if (!(await may('health'))) return false
  await Health().addStretch(HEALTH.stretches[1], 0, from, to)
  return true
}

// Bluetooth --------------------------------------------------------------------------------------------------------

interface Heard { id: string; what: string; value: string; gone: boolean }
interface BluetoothPart {
  near(services: string[], ms: number): Promise<Device[]>
  connect(id: string): Promise<Trait[]>
  read(id: string, what: string): Promise<string>
  write(id: string, what: string, base64: string): Promise<void>
  follow(id: string, what: string, on: boolean): Promise<void>
  leave(id: string): Promise<void>
  addListener(name: 'heard', f: (e: Heard) => void): { remove(): void }
}
const Bluetooth = () => part<BluetoothPart>('ReachBluetooth')
export interface Device { id: string; name: string; /** Closer to 0 is nearer. */ strength: number; services: string[] }
/** One thing a device can tell or be told. `what` is its number in the Bluetooth standard, such as 2A37 for a heart rate. */
export interface Trait { service: string; what: string; reads: boolean; writes: boolean; follows: boolean }
/** Small devices near you that say they are there. `services` keeps to some kinds, such as ['180D'] for heart rate straps. */
export const devices = async (seconds = 5, services: string[] = []): Promise<Device[] | null> => ((await may('bluetooth')) ? Bluetooth().near(services, seconds * 1000) : null)
/** Opens the line to a device. Values go and come as base64. */
export async function connect(id: string) {
  const B = Bluetooth(), traits = await B.connect(id)
  return {
    traits,
    read: (what: string) => B.read(id, what),
    write: (what: string, base64: string) => B.write(id, what, base64),
    /** Hears each new value, until you call what it gives back. */
    follow: async (what: string, hear: (base64: string) => void) => {
      const sub = B.addListener('heard', (e) => { if (e.id === id && e.what.toLowerCase() === what.toLowerCase()) hear(e.value) })
      try { await B.follow(id, what, true) } catch (e) { sub.remove(); throw e }
      return () => { sub.remove(); void B.follow(id, what, false).catch(() => {}) }
    },
    leave: () => B.leave(id),
  }
}

// Your Wi-Fi -------------------------------------------------------------------------------------------------------

/** The kinds of devices that can be looked for. iOS wants the list before the app is built. */
export const KINDS = { web: '_http', airplay: '_airplay', chromecast: '_googlecast', spotify: '_spotify-connect', sonos: '_sonos', hue: '_hue', homekit: '_hap', matter: '_matter', printer: '_ipp', shelly: '_shelly', esphome: '_esphomelib', homeassistant: '_home-assistant', wled: '_wled' } as const
export interface Nearby { name: string; /** Empty when it didn't say. */ address: string; port: number }
export async function onWifi(kind: keyof typeof KINDS, seconds = 4): Promise<Nearby[] | null> {
  if (!Object.hasOwn(KINDS, kind)) throw new Error('That kind of device can\'t be looked for.')
  if (!(await may('wifi'))) return null
  return (await part<{ find(type: string, ms: number): Promise<(Nearby & { type: string })[]> }>('ReachNearby').find(`${KINDS[kind]}._tcp`, seconds * 1000)).map(({ name, address, port }) => ({ name, address, port }))
}
/** Whether this is an address inside your own home. */
export const atHome = (address: string) => {
  const n = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(address)?.slice(1).map(Number)
  return Boolean(n && n.every((x) => x < 256) && (n[0] === 10 || (n[0] === 192 && n[1] === 168) || (n[0] === 172 && n[1] >= 16 && n[1] < 32) || (n[0] === 169 && n[1] === 254)))
}
/** Talks to a device on your Wi-Fi, in its own web language. Nothing outside your home can be reached this way. */
export async function askDevice({ address, port = 80 }: { address: string; port?: number }, path: string, how: { method?: 'GET' | 'PUT' | 'POST'; body?: string } = {}): Promise<{ status: number; text: string }> {
  if (!atHome(address) || !Number.isInteger(port) || !path.startsWith('/')) throw new Error('This only reaches devices on your own Wi-Fi.')
  const r = await fetch(`http://${address}:${port}${path}`, { method: how.method ?? 'GET', body: how.body, credentials: 'omit', redirect: 'error', ...(how.body && { headers: { 'Content-Type': 'application/json' } }) })
  return { status: r.status, text: await r.text() }
}

// Apple Home -------------------------------------------------------------------------------------------------------

interface HomePart { things(): Promise<Thing[] | null>; set(id: string, value: number): Promise<void>; scenes(): Promise<Scene[] | null>; run(id: string): Promise<void> }
const Home = () => part<HomePart>('ReachHome')
/** One thing you can see or set of a device: on (0 or 1), brightness (0 to 100), temperature in Celsius, and so on. `known` is false when it didn't answer. */
export interface Thing { id: string; thing: string; room: string; home: string; kind: string; value: number; known: boolean; /** Can be changed. */ sets: boolean; /** Answers right now. */ here: boolean }
export interface Scene { id: string; name: string; home: string }
export const atHomeNow = async (): Promise<Thing[] | null> => ((await may('home')) ? Home().things() : null)
export async function setThing(id: string, value: number): Promise<boolean> { if (!(await may('home'))) return false; await Home().set(id, value); return true }
export const scenes = async (): Promise<Scene[] | null> => ((await may('home')) ? Home().scenes() : null)
export async function runScene(id: string): Promise<boolean> { if (!(await may('home'))) return false; await Home().run(id); return true }

// Music ------------------------------------------------------------------------------------------------------------

interface MusicPart { now(): Promise<Song | null>; playing(): Promise<boolean>; songs(by: string, count: number): Promise<Song[]>; playlists(): Promise<Playlist[]>; play(ids: string[], playlist: string): Promise<void>; control(what: string): Promise<void> }
const Music = () => part<MusicPart>('ReachMusic')
export interface Song { id: string; title: string; artist: string; album: string; seconds: number; /** How often you played it. */ played: number; /** When you last did, or 0. */ last: number }
export interface Playlist { id: string; name: string; count: number }
/** The song in the Music app now. Other apps, such as Spotify, don't show here. */
export const playing = async (): Promise<{ song: Song | null; on: boolean } | null> => ((await may('music')) ? { song: await Music().now(), on: await Music().playing() } : null)
/** Songs in your library: what you play most, or what you played last. */
export const songs = async (by: 'played' | 'recent' = 'recent', count = 50): Promise<Song[] | null> => ((await may('music')) ? Music().songs(by, Math.min(count, 500)) : null)
export const playlists = async (): Promise<Playlist[] | null> => ((await may('music')) ? Music().playlists() : null)
/** Plays songs or a playlist in the Music app. */
export async function play(what: { songs: string[] } | { playlist: string }): Promise<boolean> {
  if (!(await may('music'))) return false
  await Music().play('songs' in what ? what.songs : [], 'playlist' in what ? what.playlist : '')
  return true
}
export async function music(what: 'play' | 'pause' | 'next' | 'back'): Promise<boolean> { if (!(await may('music'))) return false; await Music().control(what); return true }

// Tags -------------------------------------------------------------------------------------------------------------

interface TagsPart { has(): boolean; tap(why: string, write: string | null): Promise<string[] | null> }
export const canTag = () => native<TagsPart>('ReachTags')?.has() ?? false
/** Reads a sticker or card you hold to the top of your iPhone: the links and texts on it. `why` is shown in iOS's sheet. Null when you closed that. */
export const readTag = (why: string) => part<TagsPart>('ReachTags').tap(why, null)
/** Puts a link or a text on a tag, in place of what was on it. True when it is on there. */
export const writeTag = async (why: string, text: string) => (await part<TagsPart>('ReachTags').tap(why, text)) !== null

// Alarms -----------------------------------------------------------------------------------------------------------

interface AlarmsPart { set(title: string, at: number | null, hour: number, minute: number, days: number[]): Promise<string>; list(): Promise<string[]>; stop(id: string): Promise<void> }
const Alarms = () => part<AlarmsPart>('ReachAlarms')
/** Rings like the Clock app, also in silent mode. Once at a time, or at an hour and minute on days of the week, where 0 is Sunday. Gives its id to keep, or null when you said no. For a friendly nudge, use a reminder. */
export async function setAlarm(title: string, when: { at: number } | { hour: number; minute: number; days?: number[] }): Promise<string | null> {
  if (!(await may('alarms'))) return null
  return 'at' in when ? Alarms().set(title, when.at, 0, 0, []) : Alarms().set(title, null, when.hour, when.minute, when.days ?? [])
}
/** The ids of alarms that are still to ring. */
export const alarms = async (): Promise<string[]> => Alarms().list()
export const stopAlarm = async (id: string) => Alarms().stop(id)
