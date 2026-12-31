import { requestRecordingPermissionsAsync } from 'expo-audio'
import { requireOptionalNativeModule, type NativeModule } from 'expo'

type Events = { heard: (e: { sound: string }) => void; loud: (e: { loud: number }) => void; quiet: () => void; ended: () => void }
declare class Native extends NativeModule<Events> {
  start(rate: number, needsMicrophone: boolean): Promise<void>
  play(sound: string): Promise<void>
  hush(): Promise<void>
  mute(on: boolean): Promise<void>
  stop(): Promise<void>
}

/** The microphone and the speaker of a conversation. */
export interface Voice {
  /** Asks for the microphone. False when you said no. */ allowed(): Promise<boolean>
  start(rate: number, on: { heard: (sound: string) => void; loud: (loud: number) => void; quiet: () => void; ended: () => void }): Promise<void>
  play(sound: string): void
  hush(): void
  mute(on: boolean): void
  stop(): void
}

const native = requireOptionalNativeModule<Native>('Voice')
let subs: { remove(): void }[] = []
const quietly = (p?: Promise<void>) => void p?.catch(() => {})

export const voice: Voice = {
  allowed: async () => (await requestRecordingPermissionsAsync()).granted,
  async start(rate, on) {
    if (!native) throw new Error('This version of the app has no voice yet.')
    subs.forEach((s) => s.remove())
    subs = [native.addListener('heard', (e) => on.heard(e.sound)), native.addListener('loud', (e) => on.loud(e.loud)), native.addListener('quiet', on.quiet), native.addListener('ended', on.ended)]
    // The Macs that test the app have no microphone.
    await native.start(rate, !process.env.EXPO_PUBLIC_TEST_CLAUDE)
  },
  play: (sound) => quietly(native?.play(sound)),
  hush: () => quietly(native?.hush()),
  mute: (on) => quietly(native?.mute(on)),
  stop() { subs.forEach((s) => s.remove()); subs = []; quietly(native?.stop()) },
}
