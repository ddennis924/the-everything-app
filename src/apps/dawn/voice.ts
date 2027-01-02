import { RecordingPresets, type RecordingOptions } from 'expo-audio'

/** A voice, small enough to keep every dream. In the folder iOS never empties by itself. */
export const VOICE: RecordingOptions = { ...RecordingPresets.HIGH_QUALITY, directory: 'document', fileName: 'dawn', numberOfChannels: 1, bitRate: 64000, isMeteringEnabled: true }
/** The folder of a recording. iOS moves it with an update, so only names are saved, never whole addresses. */
export const folderOf = (uri: string | null) => (uri ?? '').replace(/[^/]*$/, '')
export const lengthOf = (secs: number) => `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')}`
