import { saved } from '../../kit/saved'

// Small pictures for the Home Screen, where nothing can be drawn with more than circles and boxes. Portraits.tsx makes them
// while the app is open.

export const stamps = saved<Record<string, string>>('everything.stamps', {})

export const MOODS = ['asleep', 'calm', 'happy'] as const
export type Mood = (typeof MOODS)[number]
export const moodOf = (close: number): Mood => (close < 0.2 ? 'asleep' : close > 0.55 ? 'happy' : 'calm')

const SHAPES = 6, COLORS = 7
/** Two friends with the same shape and color share their pictures. */
export const alienStamp = (id: number, color: number, mood: Mood) => `small.alien.${id % SHAPES}.${color % COLORS}.${mood}`
export const faceStamp = (id: number) => `small.face.${id}`
/** From before they were this small, and from the haze around the star. */
export const isOld = (name: string) => /^(alien|face|glow)/.test(name)
