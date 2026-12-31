import { listen, listening, stopListening } from '../../kit/listen'
import type { More } from './link'
import { change, post, putBack, unsent, unsentFor } from './unsent'

/** What it listens for in this app's chat. */
export const earFor = (of: string) => `builder ${of}`

/** Listens for this app. What you typed, the pictures and the plan go along with the first thing you say. */
export function talk(of: string, onSend: (text: string, more: More) => boolean) {
  void listen(earFor(of), (said) => {
    const { text } = unsentFor(unsent.get(), of)
    change(of, { text: [text.trim(), said].filter(Boolean).join(' ') })
    if (post(of, onSend)) {
      // A new app opens now, with a chat of its own.
      if (!of) stopTalking(of)
      return true
    }
    change(of, { text })
    return 'Not connected right now. Your words are still here.'
  }, (left) => putBack(of, left))
}
/** Stops, and leaves what wasn't sent in the box. */
export function stopTalking(of: string) {
  if (listening.get().for !== earFor(of)) return
  const left = stopListening()
  if (left) putBack(of, left)
}
