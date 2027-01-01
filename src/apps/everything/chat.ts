import { Alert, Linking } from 'react-native'
import { log, type Friend } from './core'
import { store } from './store'

/** Opens the chat with someone. It can't see whether you sent something, so opening it counts, and "Texted" takes it back. */
export async function openChat(friend: Friend, link: string, day: string) {
  try {
    await Linking.openURL(link)
    store.set((d) => log(d, friend.id, { day, kind: 'text', from: 'hand', by: 'me' }))
  } catch {
    Alert.alert('That chat did not open', `You can change how to reach ${friend.name} in the menu.`)
  }
}
