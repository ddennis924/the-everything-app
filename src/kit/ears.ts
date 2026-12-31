import { requestRecordingPermissionsAsync } from 'expo-audio'
import { requireOptionalNativeModule, type NativeModule } from 'expo'
import { standIn } from './standin'

export interface On { words: (text: string, sure: boolean) => void; loud: (loud: number) => void; getting: () => void; ended: (problem?: string) => void }
/** The microphone, and what turns speech into words. */
export interface Ears {
  /** Asks for the microphone. False when you said no. */ allowed(): Promise<boolean>
  start(on: On): Promise<void>
  /** Makes sure of what was said so far, and goes on listening. */ settle(): Promise<void>
  /** The same words without the ums and restarts. Empty when it can't. */ tidy(text: string): Promise<string>
  stop(): void
}

type Events = { words: (e: { text: string; sure: boolean }) => void; loud: (e: { loud: number }) => void; getting: () => void; ended: (e: { problem?: string }) => void }
declare class Native extends NativeModule<Events> { start(language: string): Promise<void>; settle(): Promise<void>; tidy(text: string): Promise<string>; stop(): Promise<void> }

const native = requireOptionalNativeModule<Native>('Ears')
let subs: { remove(): void }[] = []
const drop = () => { subs.forEach((s) => s.remove()); subs = [] }

const phone: Ears = {
  allowed: async () => (await requestRecordingPermissionsAsync()).granted,
  async start(on) {
    if (!native) throw new Error("This version of the app can't listen yet.")
    drop()
    subs = [native.addListener('words', (e) => on.words(e.text, e.sure)), native.addListener('loud', (e) => on.loud(e.loud)), native.addListener('getting', on.getting), native.addListener('ended', (e) => on.ended(e?.problem))]
    await native.start(Intl.DateTimeFormat().resolvedOptions().locale)
  },
  settle: async () => { await native?.settle() },
  tidy: async (text) => (await native?.tidy(text)) ?? '',
  stop() { drop(); void native?.stop().catch(() => {}) },
}
/** Apple's speech model doesn't run on a simulated iPhone, so the test on GitHub has a stand-in that hears the same thing every time. */
export const ears: Ears = process.env.EXPO_PUBLIC_TEST_CLAUDE ? standIn : phone
