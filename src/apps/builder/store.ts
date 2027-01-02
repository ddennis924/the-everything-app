import { changeIt, openable, trials, type Tile } from '../../kit/app'
import { hideDraft } from '../../kit/onHome'
import { savedIn } from '../../kit/saved'
import { secrets } from '../../kit/secrets'
import { storage } from '../../kit/storage'
import { createStore } from '../../kit/store'
import { empty, unfinished, type Data, type Door, type Draft } from './core'

export const store = savedIn(storage)<Data>('builder', empty)

/** The apps in this version of Everything that can be changed here. */
export const hereNow = () => [...openable.get(), ...Object.keys(trials.get())]
const tilesOf = (d: Data): Tile[] => (d.home ? unfinished(d.drafts, hereNow()).map((x) => ({ name: x.name, symbol: x.symbol, color: x.color, open: { pathname: '/builder/[app]', params: { app: x.folder } }, note: 'Unfinished' })) : [])
/** Unfinished apps, for the home screen. */
export const tiles = createStore<Tile[]>(tilesOf(store.get()))
for (const s of [store, openable, trials]) s.subscribe(() => tiles.set(() => tilesOf(store.get())))

const read = <T>(key: string): T | null => {
  try { return JSON.parse(secrets.get(key) ?? 'null') as T | null } catch { return null }
}
function readKept<T>(key: string): T | null {
  try { return JSON.parse(storage.get(key) || 'null') as T | null } catch { return null }
}
/** The way to your server. It is in the Keychain. */
export const door = createStore<Door | null>(read('builder.door'), (d) => void (d ? secrets.set('builder.door', JSON.stringify(d)) : secrets.remove('builder.door')))
const offer = () => changeIt.set(() => (door.get() ? (app) => ({ pathname: '/builder/[app]', params: { app } }) : null))
offer()
door.subscribe(offer)
/** Lets this phone, and only this phone, put a finished app in the repository. */
export const pen = createStore<string | null>(secrets.get('builder.github'), (t) => void (t ? secrets.set('builder.github', t) : secrets.remove('builder.github')))

const mine = (folder: string, key: string) => key === folder || key.startsWith(`${folder}.`)
const keysOf = (folder: string) => (storage.get(`builder.keys.${folder}`) || '').split(' ').filter(Boolean)
/** Whether a finished app's own data may be copied into a draft of it: it says so itself, or you kept it from here. One with `trial` never gets yours. */
const known = (folder: string) => !trials.get()[folder] && (openable.get().includes(folder) || storage.get(`builder.kept.${folder}`) === 'yes')
/** Where a draft keeps its things. It starts with a copy of what the finished app has, and never writes to that. */
export const placeFor = (folder: string) => ({
  get: (key: string) => {
    if (!mine(folder, key)) throw new Error('An app may only open its own data.')
    return storage.get(`builder.draft.${key}`) || (known(folder) ? storage.get(key) : null)
  },
  set: (key: string, value: string) => {
    if (!mine(folder, key)) throw new Error('An app may only save its own data.')
    if (!keysOf(folder).includes(key)) storage.set(`builder.keys.${folder}`, [...keysOf(folder), key].join(' '))
    storage.set(`builder.draft.${key}`, value)
  },
})
/** The same things for an older version you only look at. What it saves is forgotten, so it can't spoil anything for the newer ones. */
export function placeToLook(folder: string) {
  const real = placeFor(folder), own = new Map<string, string>()
  return {
    get: (key: string) => own.get(key) ?? real.get(key),
    set: (key: string, value: string) => { real.get(key); own.set(key, value) },
  }
}
/** Throws away what you tried out, so the next draft starts from the finished app's data again. */
export function forgetDraft(folder: string) {
  for (const key of keysOf(folder)) storage.set(`builder.draft.${key}`, '')
  storage.set(`builder.good.${folder}`, '')
  hideDraft(folder)
}
/** A new app takes along what you put in while it was a draft. An app that is already here keeps its own. */
export function handOver(folder: string) {
  // What was tried on made-up data is never yours.
  if (trials.get()[folder]) return
  if (!openable.get().includes(folder)) for (const key of keysOf(folder)) {
    const had = storage.get(`builder.draft.${key}`)
    if (had && !storage.get(key)) storage.set(key, had)
  }
  storage.set(`builder.kept.${folder}`, 'yes')
  hideDraft(folder)
  for (const key of keysOf(folder)) storage.set(`builder.draft.${key}`, '')
}

/** An app that is being kept. It is remembered while Everything is closed, because GitHub goes on without it. */
export interface Trying { folder: string; /** What it is called. */ name?: string; /** The commit GitHub has. Without one, this iPhone still has to save it. */ commit?: string; /** A commit that was made, and what is in it. It may not have reached GitHub. */ made?: string; tree?: string; /** The one before it, which may still be in the checks. */ last?: { made: string; tree?: string }; /** The version on your server that it is. */ at?: string; /** Your server knows it is kept. */ told?: true }
/** An older version of Everything remembered only one, and told your server right away. */
export const remembered = (had: Trying | Trying[] | null): Trying[] => (Array.isArray(had) ? had : had ? [{ ...had, told: true }] : [])
export const testing = createStore<Trying[]>(remembered(readKept('builder.testing')), (t) => storage.set('builder.testing', JSON.stringify(t)))

/** The last version that worked, so a draft also opens without a connection. */
export const good = {
  get: (folder: string): Draft | null => { try { return JSON.parse(storage.get(`builder.good.${folder}`) || 'null') as Draft | null } catch { return null } },
  set: (folder: string, p: Draft) => storage.set(`builder.good.${folder}`, JSON.stringify(p)),
}
/** Set while a version is being tried. Still set at the next start means that version took the whole app down. */
export const trying = { get: () => storage.get('builder.trying') || '', set: (what: string) => storage.set('builder.trying', what) }
