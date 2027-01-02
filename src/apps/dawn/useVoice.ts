import { getRecordingPermissionsAsync, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from 'expo-audio'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { useSharedValue } from 'react-native-reanimated'
import { addClip, loudness, nextClip, RANGE, waveOf } from './core'
import { store } from './store'
import { VOICE } from './voice'

/** How often it listens how loud you are, in milliseconds. */
const EVERY = 50
/** Shorter than this was a slip of the thumb. */
const SLIP = 1

/** `cut` is when the iPhone was locked in the middle. What was said until then is kept. */
export type Voice = 'off' | 'asking' | 'starting' | 'on' | 'saving' | 'cut' | 'busy'
/** Records your voice into a dream. It only stops when you say so, or when you leave. */
export function useVoice(day: string) {
  const recorder = useAudioRecorder(VOICE), [on, setOn] = useState<Voice>('off'), [secs, setSecs] = useState(0), level = useSharedValue(0)
  const now = useRef<{ name: string; from: number } | null>(null), levels = useRef<number[]>([]), ms = useRef(0), here = useRef(true)

  // The loudness goes straight to the drawing, so it follows every word. Only the seconds draw the page again.
  useEffect(() => {
    if (on !== 'on') return level.set(0)
    let range = RANGE
    const timer = setInterval(() => {
      const { durationMillis, metering } = recorder.getStatus()
      if (!now.current || !durationMillis) return
      const heard = loudness(metering ?? -60, range)
      range = heard
      ms.current = durationMillis
      levels.current.push(heard.level)
      level.set(heard.level)
      setSecs(Math.floor(durationMillis / 1000))
    }, EVERY)
    return () => clearInterval(timer)
  }, [on, recorder, level])

  /** Puts what was said with the dream. Gives back how many seconds, or 0 when there was nothing. */
  const keep = useCallback(() => {
    const clip = now.current, secs = (ms.current || Date.now() - (clip?.from ?? Date.now())) / 1000
    now.current = null
    if (!clip || secs < SLIP) return 0
    store.set(addClip({ name: clip.name, secs: Math.round(secs), wave: waveOf(levels.current) }, day))
    return secs
  }, [day])
  const stop = useCallback(async (cut = false) => {
    if (!now.current) return 0
    setOn('saving')
    await recorder.stop().catch(() => {})
    const secs = keep()
    void setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {})
    if (here.current) setOn(cut && secs ? 'cut' : 'off')
    return secs
  }, [recorder, keep])
  /** False when the microphone isn't allowed. */
  const start = useCallback(async () => {
    setOn('starting')
    try {
      if (!(await getRecordingPermissionsAsync()).granted) {
        setOn('asking')
        if (!(await requestRecordingPermissionsAsync()).granted) { setOn('off'); return false }
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true })
      const name = nextClip(store.get())
      await recorder.prepareToRecordAsync({ ...VOICE, fileName: name.replace(/\.m4a$/, '') })
      // You left while it was getting ready.
      if (!here.current) return true
      levels.current = []
      ms.current = 0
      setSecs(0)
      recorder.record()
      now.current = { name, from: Date.now() }
      setOn('on')
    } catch {
      if (here.current) setOn('busy')
    }
    return true
  }, [recorder])

  useEffect(() => {
    here.current = true
    return () => { here.current = false; keep() }
  }, [keep])
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'background') void stop(true) })
    return () => sub.remove()
  }, [stop])
  return { on, secs, level, start, stop }
}
