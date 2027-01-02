import { may, openSettings, stateOf, type State } from './doors'

// Your own things on this iPhone: contacts, calendar, reminders, photos and files, and Face ID. `reach.ts` has Health and what is around you. iOS asks you the first time one
// of these is used, once for all of Everything. Each gives plain data, or null when you said no.
// An app can add things and tick off a reminder. Nothing here changes or deletes what was there, so a mistake in an app can't either.
// The native halves are only loaded when they are used.

const Contacts = () => require('expo-contacts') as typeof import('expo-contacts')
const Calendar = () => require('expo-calendar') as typeof import('expo-calendar')
const Photos = () => require('expo-media-library') as typeof import('expo-media-library')
const Lock = () => require('expo-local-authentication') as typeof import('expo-local-authentication')

const DOORS = ['contacts', 'calendar', 'reminders', 'photos', 'save photos', 'camera', 'microphone', 'location', 'motion', 'notifications', 'health', 'bluetooth', 'wifi', 'home', 'music', 'alarms'] as const
export type Personal = (typeof DOORS)[number]

/** What you said before, without asking: 'ask' means iOS will ask you the first time. After a 'no', only Settings can change it. 'asked' means iOS keeps the answer to itself, and 'gone' that this iPhone doesn't have it. */
export async function mayUse(what: 'contacts' | 'calendar' | 'reminders' | 'photos' | 'save photos'): Promise<'yes' | 'no' | 'ask'>
export async function mayUse(what: Personal): Promise<State>
export async function mayUse(what: Personal): Promise<State> {
  if (!DOORS.includes(what)) throw new Error('There is nothing by that name to ask for.')
  return stateOf(what)
}
export { openSettings }

/** `birthday` has no year when the contact has none. `photo` is a small picture, for an `Image`. */
export interface Person { id: string; name: string; phones: string[]; emails: string[]; birthday: { year?: number; month: number; day: number } | null; photo: string | null }
/** Everyone in Contacts, or only the ones you let the app see. `month` counts from 1. */
export async function people(): Promise<Person[] | null> {
  if (!(await may('contacts'))) return null
  const { Contact, ContactField: F } = Contacts()
  const all = await Contact.getAllDetails([F.FULL_NAME, F.PHONES, F.EMAILS, F.BIRTHDAY, F.THUMBNAIL] as const)
  return all.map((p) => ({
    id: p.id, name: p.fullName ?? '', photo: p.thumbnail ?? null, birthday: p.birthday ?? null,
    phones: p.phones.flatMap((x) => (x.number ? [x.number] : [])), emails: p.emails.flatMap((x) => (x.address ? [x.address] : [])),
  }))
}

/** `from` and `to` are times as `Date.now()` gives them. */
export interface Plan { id: string; title: string; from: number; to: number; allDay: boolean; place: string; calendar: string }
const time = (d: string | Date | null | undefined) => (d ? new Date(d).getTime() : null)
/** What is in the calendar between two times, the earliest first. */
export async function plans(from: number, to: number): Promise<Plan[] | null> {
  if (!(await may('calendar'))) return null
  const C = Calendar(), all = await C.getCalendars(C.EntityTypes.EVENT), names = new Map(all.map((c) => [c.id, c.title]))
  if (!all.length) return []
  const found = await C.listEvents(all.map((c) => c.id), new Date(from), new Date(to))
  return found.map((e) => ({ id: e.id, title: e.title, from: time(e.startDate)!, to: time(e.endDate)!, allDay: e.allDay, place: e.location ?? '', calendar: names.get(e.calendarId) ?? '' })).sort((a, b) => a.from - b.from)
}
/** Puts something in your usual calendar. False when you said no. */
export async function addPlan(p: { title: string; from: number; to: number; allDay?: boolean; place?: string; notes?: string }): Promise<boolean> {
  if (!(await may('calendar'))) return false
  await Calendar().getDefaultCalendarSync().createEvent({ title: p.title, startDate: new Date(p.from), endDate: new Date(p.to), allDay: p.allDay ?? false, ...(p.place && { location: p.place }), ...(p.notes && { notes: p.notes }) })
  return true
}

export interface Todo { id: string; title: string; due: number | null; list: string }
/** What is still open in Reminders. */
export async function todos(): Promise<Todo[] | null> {
  if (!(await may('reminders'))) return null
  const C = Calendar(), lists = await C.getCalendars(C.EntityTypes.REMINDER)
  const found = await Promise.all(lists.map(async (l) => (await l.listReminders(null, null, C.ReminderStatus.INCOMPLETE)).map((r) => ({ id: r.id ?? '', title: r.title ?? '', due: time(r.dueDate), list: l.title }))))
  return found.flat()
}
/** Adds to Reminders, in the list with this name or else the first one. False when you said no. */
export async function addTodo(t: { title: string; due?: number; list?: string }): Promise<boolean> {
  if (!(await may('reminders'))) return false
  const C = Calendar(), lists = (await C.getCalendars(C.EntityTypes.REMINDER)).filter((l) => l.allowsModifications), list = lists.find((l) => l.title === t.list) ?? lists[0]
  if (!list) throw new Error('There is no list in Reminders to add to.')
  await list.createReminder({ title: t.title, ...(t.due !== undefined && { dueDate: new Date(t.due) }) })
  return true
}
/** Ticks off a reminder. */
export async function finishTodo(id: string): Promise<boolean> {
  if (!(await may('reminders'))) return false
  await (await Calendar().ExpoCalendarReminder.get(id)).update({ completed: true, completionDate: new Date() })
  return true
}

/** Saves a picture or a video from a file on this iPhone to Photos. To let someone pick one, use `expo-image-picker`, which needs no permission. */
export async function savePhoto(file: string): Promise<boolean> {
  if (!/^file:\/\//i.test(file)) throw new Error('Only a file on this iPhone can be saved to Photos.')
  if (!(await may('save photos'))) return false
  await Photos().Asset.create(file)
  return true
}
export interface Photo { id: string; /** For an `Image`. */ uri: string; at: number | null; width: number; height: number }
/** The newest pictures in Photos, or the newest of the ones you let the app see. */
export async function latestPhotos(count = 30): Promise<Photo[] | null> {
  if (!(await may('photos'))) return null
  const P = Photos(), found = await new P.Query().eq(P.AssetField.MEDIA_TYPE, P.MediaType.IMAGE).orderBy({ key: P.AssetField.CREATION_TIME, ascending: false }).limit(Math.min(count, 100)).exe()
  return Promise.all(found.map(async (a) => { const i = await a.getInfo(); return { id: a.id, uri: i.uri, at: i.creationTime, width: i.width, height: i.height } }))
}

/** Lets you pick a file, such as a list or a note, and gives what is in it. Null when you picked none. `base64` is for a file that isn't text. */
export async function pickFile(as: 'text' | 'base64' = 'text'): Promise<{ name: string; content: string } | null> {
  const got = await (require('expo-document-picker') as typeof import('expo-document-picker')).getDocumentAsync({ copyToCacheDirectory: true, multiple: false })
  if (got.canceled) return null
  const { File } = require('expo-file-system') as typeof import('expo-file-system'), [{ uri, name }] = got.assets, file = new File(uri)
  const content = as === 'text' ? await file.text() : await file.base64()
  file.delete()
  return { name, content }
}
/** Makes a file with this text and opens iOS's own sheet, to send or keep it. */
export async function shareFile(name: string, text: string): Promise<void> {
  const { File, Paths } = require('expo-file-system') as typeof import('expo-file-system'), file = new File(Paths.cache, name.replace(/[^\w .-]/g, '').replace(/^\.+/, '') || 'file.txt')
  file.create({ overwrite: true })
  file.write(text)
  await (require('expo-sharing') as typeof import('expo-sharing')).shareAsync(file.uri)
}

/** Checks with Face ID, or the passcode, that it is you. `why` is shown with it. Not for keeping secrets: it only says yes or no. */
export async function isItYou(why: string): Promise<boolean> {
  return (await Lock().authenticateAsync({ promptMessage: why })).success
}
