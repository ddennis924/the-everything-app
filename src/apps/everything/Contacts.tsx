import { useImage } from '@shopify/react-native-skia'
import { useEffect } from 'react'
import { Alert, AppState } from 'react-native'
import { done } from '../../kit/feel'
import { mayUse, openSettings, people } from '../../kit/personal'
import { createStore, useStore } from '../../kit/store'
import { isFriend, type Friend } from './core'
import { cutMiddle, faces, lendFace, lent, printFrom } from './faces'
import { contactOf, decide, keepsOwn, maybe, merged, withNumbers, type One } from './match'
import { store } from './store'

// Keeps friends the way they are in Contacts: a new photo there shows up here, and a missing number is filled in.
// It runs when you open Orbit, once you allowed Contacts, and never asks for that by itself.

/** `take` is for a photo you asked for. Otherwise it is only taken when it is new. */
interface Job { id: number; uri: string; take?: boolean }
/** Photos to look at, one at a time. */
const coming = createStore<Job[]>([])
/** How the last look went, for the row that starts one. */
export const sync = createStore<{ busy: boolean; done: boolean; photos: number; numbers: number; /** Friends who aren't found in Contacts. */ lost: string[]; wrong: '' | 'no' | 'failed' }>({ busy: false, done: false, photos: 0, numbers: 0, lost: [], wrong: '' })

export async function everyone(): Promise<One[] | null> {
  const found = await people()
  return found && merged(found)
}
/** Brings these photos over. */
export const lend = (jobs: Job[]) => coming.set((was) => [...was.filter((x) => !jobs.some((j) => j.id === x.id)), ...jobs])

let last = 0
/** Looks at everyone on the map. iOS asks for Contacts here when you never answered that. */
export async function syncContacts() {
  if (sync.get().busy) return
  last = Date.now()
  sync.set((s) => ({ ...s, busy: true, wrong: '' }))
  try {
    const all = await everyone()
    if (!all) return sync.set((s) => ({ ...s, busy: false, wrong: 'no' }))
    const had = store.get()
    store.set((d) => withNumbers(d, all))
    const d = store.get(), have = faces.get(), known = lent.get(), found = d.friends.map((f) => ({ f, p: contactOf(d, f, all) }))
    const jobs = found.flatMap(({ f, p }) => (p?.photo && !keepsOwn(known[f.id], Boolean(have[f.id])) ? [{ id: f.id, uri: p.photo }] : []))
    const numbers = d.friends.filter((f) => d.reach?.[f.id]?.phone && !had.reach?.[f.id]?.phone).length
    sync.set((s) => ({ ...s, done: true, busy: jobs.length > 0, photos: 0, numbers, lost: found.filter((x) => !x.p).map((x) => x.f.name) }))
    lend(jobs)
  } catch {
    sync.set((s) => ({ ...s, busy: false, wrong: 'failed' }))
  }
}

/** Finds one friend in Contacts and takes their photo, also over one you chose. Asks who it is when only the first name fits. */
export async function photoFromContacts(f: Friend) {
  const may = await mayUse('contacts').catch(() => 'no' as const)
  if (may === 'no') return Alert.alert('Orbit may not see your contacts', 'You can allow it in Settings, under Contacts.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Open Settings', onPress: () => void openSettings() }])
  const look = async () => {
    try {
      const all = await everyone()
      if (!all) return
      const d = store.get(), sure = contactOf(d, f, all), could = sure ? [] : maybe(d, f, all).slice(0, 6)
      const use = (p: One) => {
        // From now on they are found by themselves.
        store.set((now) => withNumbers(contactOf(now, f, all) === p ? now : isFriend(now, p.name, f.id), all))
        if (p.photo) { lend([{ id: f.id, uri: p.photo, take: true }]); done() } else Alert.alert(`No photo of ${p.name} yet`, 'Add one in Contacts, and it shows up here the next time you open Orbit.')
      }
      if (sure) return use(sure)
      if (!could.length) return Alert.alert(`${f.name} is not in Contacts`, 'The name there has to start the same way as here.')
      Alert.alert(`Who is ${f.name}?`, 'Orbit then finds them by itself.', [...could.map((p) => ({ text: p.name, onPress: () => use(p) })), { text: 'Nobody here', style: 'cancel' as const }])
    } catch {
      Alert.alert('That did not work', 'Your contacts could not be read.')
    }
  }
  if (may === 'yes') return look()
  Alert.alert(`Look up ${f.name} in Contacts?`, 'Orbit takes over their photo and number, and keeps that on this iPhone. iOS asks you first.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Continue', onPress: () => void look() }])
}

function Lend({ id, uri, take }: Job) {
  // Where a photo came from isn't known for the ones from before.
  const face = faces.get()[id], had = lent.get()[id], unsure = Boolean(face && !had && !take)
  const end = () => {
    coming.set((all) => all.filter((x) => x.id !== id))
    if (!coming.get().length) sync.set((s) => (s.busy ? { ...s, busy: false } : s))
  }
  const image = useImage(uri.startsWith('/') ? `file://${uri}` : uri, end), now = useImage(unsure ? face : null, end)
  useEffect(() => {
    if (!image || (unsure && !now)) return
    const work = async () => {
      const print = await printFrom(image), { take: fresh, lent: next } = decide(had, Boolean(face), print, now ? await printFrom(now) : undefined)
      if (!take && !fresh) {
        if (next !== had && lent.get()[id] === had) lent.set((all) => ({ ...all, [id]: next }))
        return
      }
      const made = await cutMiddle(image)
      // Meanwhile they can be removed, or have another photo.
      if (!store.get().friends.some((f) => f.id === id) || faces.get()[id] !== face) return
      lendFace(id, made, print)
      sync.set((s) => (s.busy ? { ...s, photos: s.photos + 1 } : s))
    }
    work().catch(() => {}).finally(end)
  }, [image, now]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

/** Does the work, and looks again each time you come back to Orbit. Shows nothing itself. */
export function FromContacts() {
  const [next] = useStore(coming)
  useEffect(() => {
    let away = false, timer: ReturnType<typeof setTimeout> | undefined
    const soon = () => {
      clearTimeout(timer)
      // Not while the app is opening, and not each time you only switch for a second.
      timer = setTimeout(() => {
        if (Date.now() - last < 20000 || !store.get().friends.length) return
        mayUse('contacts').then((may) => { if (may === 'yes') void syncContacts() }, () => {})
      }, 2500)
    }
    soon()
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') { away = true; clearTimeout(timer) }
      if (state === 'active' && away) { away = false; soon() }
    })
    return () => { clearTimeout(timer); sub.remove() }
  }, [])
  return next ? <Lend key={`${next.id} ${next.take ? 'take' : ''}`} {...next} /> : null
}
