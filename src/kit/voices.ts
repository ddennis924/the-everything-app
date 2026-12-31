/** Voices for a spoken conversation. They are looked up by name, so the server and the tools can know them without the rest. */
export const VOICES = ['George', 'Sarah', 'Jessica', 'Eric', 'Lily', 'Will'] as const
export type VoiceName = (typeof VOICES)[number]
