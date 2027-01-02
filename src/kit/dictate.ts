import { useEffect } from 'react'
import { requireOptionalNativeModule, type NativeModule } from 'expo'
import { tick } from './feel'
import { calm, listen, listening, loud, sendSaid, stopListening } from './listen'

// A microphone above the keyboard, in every text box of every app here. An app does nothing for it, and never hears what
// was said before it is in the box. The native half is `BarModule.swift`: it knows the box you are in and types for you.
// A screen with a microphone of its own says so with `testID="own-ear"` on its text box.

declare class Native extends NativeModule<{ bar: (e: { what: 'talk' | 'done' | 'cancel' | 'left' }) => void }> {
  watch(): Promise<void>; show(on: string, text: string): Promise<void>; loud(loud: number): Promise<void>; type(text: string): Promise<boolean>
}
const bar = requireOptionalNativeModule<Native>('EarBar')
/** What it listens for. */
const BOX = 'keyboard'

export function useDictation() {
  useEffect(() => {
    if (!bar) return
    const mine = () => listening.get().for === BOX && listening.get().on !== 'off'
    const type = (text: string) => { if (text) void bar.type(text) }
    const subs = [
      bar.addListener('bar', ({ what }) => {
        if (what === 'talk') { tick(); void listen(BOX, (text) => { type(text); return true }, type) }
        else if (what === 'done') void sendSaid()
        else if (what === 'cancel') { tick(); stopListening(); calm(); void bar.show('off', '') }
        // The words still go in the box you left.
        else if (mine()) type(stopListening())
      }),
    ]
    const seen = listening.subscribe(() => {
      const l = listening.get()
      if (l.for === BOX) void bar.show(l.problem ? 'problem' : l.on, l.problem || l.text)
    })
    const level = loud.subscribe(() => { if (mine()) void bar.loud(loud.get()) })
    void bar.watch()
    return () => { subs.forEach((s) => s.remove()); seen(); level() }
  }, [])
}
