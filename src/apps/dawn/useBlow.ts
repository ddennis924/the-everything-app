import { getRecordingPermissionsAsync, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioStream } from 'expo-audio'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { blowing, levelOf } from './core'

/** Without any sound at all for this long, the microphone is gone, such as after a call. */
const GONE = 1500, WAKING = 400

/** `wait` is before it is known, `ask` while iOS asks, `on` when it listens, and `off` when it can't. */
export type Ear = 'wait' | 'ask' | 'on' | 'off'
/** Hears you blow at the iPhone. It only looks at how loud it is: nothing is recorded or saved. */
export function useBlow() {
  const [ear, setEar] = useState<Ear>('wait'), quiet = useRef<number | null>(null), force = useRef(0), first = useRef(0), last = useRef(0), learn = useRef(true)
  const { stream } = useAudioStream({ sampleRate: 16000, channels: 1, encoding: 'float32', onBuffer: ({ data }) => {
    last.current = Date.now()
    first.current ||= last.current
    // The first moments are the microphone waking up. The sound's own `timestamp` runs about 40 times too slow on an iPhone.
    if (last.current - first.current < WAKING) return
    const heard = blowing(levelOf(new Float32Array(data)), quiet.current, learn.current)
    quiet.current = heard.quiet
    force.current = heard.force
  } })
  useEffect(() => {
    let here = true
    const begin = async () => {
      try {
        const may = await getRecordingPermissionsAsync()
        if (!may.granted) {
          if (!may.canAskAgain || !here) return here && setEar('off')
          setEar('ask')
          if (!(await requestRecordingPermissionsAsync()).granted) return here && setEar('off')
        }
        if (!here) return
        await stream.start()
        last.current = Date.now()
        if (here) setEar('on')
        else stream.stop()
      } catch {
        if (here) setEar('off')
      }
    }
    void begin()
    return () => { here = false }
  }, [stream])
  // Before the stream itself is let go.
  useLayoutEffect(() => () => {
    try { stream.stop() } catch { /* It never started. */ }
    void setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {})
  }, [stream])
  /** How hard you blow right now, or null when it can't hear anything any more. */
  const hear = useCallback(() => (Date.now() - last.current > GONE ? null : force.current), [])
  /** Whether it gets to know the room. Not while you should be blowing. */
  const study = useCallback((on: boolean) => { learn.current = on; force.current = 0 }, [])
  const off = useCallback(() => setEar('off'), [])
  return { ear, hear, study, off }
}
