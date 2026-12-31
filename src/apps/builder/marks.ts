// What you draw with the pen. No screens in here.

export type Point = readonly [x: number, y: number]
export interface Mark { color: string; points: Point[] }
export interface Box { x: number; y: number; width: number; height: number }

/** The last one is black, or white over a dark app, where black can't be seen. */
export const pens = (dark: boolean) => ['#ff5a36', '#5546c8', dark ? '#ffffff' : '#1d1b1a'] as const
/** The number on a dot. */
export const onDot = (color: string) => (color === '#ffffff' ? '#1d1b1a' : '#ffffff')
/** How thick a line is, and how big a dot. */
export const THICK = 4.5, DOT = 14

/** A tap instead of a line. It becomes a dot with a number, to say "move 1 below 2". */
export const isDot = ({ points }: Mark) => points.every(([x, y]) => Math.hypot(x - points[0][0], y - points[0][1]) < 7)

const n = (x: number) => Math.round(x * 10) / 10
/** A smooth line through the points, as an SVG path. */
export function trace(points: readonly Point[]): string {
  const [first, ...rest] = points, last = points.at(-1)!
  let d = `M${n(first[0])} ${n(first[1])}`
  for (let i = 0; i < rest.length - 1; i++) d += `Q${n(rest[i][0])} ${n(rest[i][1])} ${n((rest[i][0] + rest[i + 1][0]) / 2)} ${n((rest[i][1] + rest[i + 1][1]) / 2)}`
  return `${d}L${n(last[0])} ${n(last[1])}`
}
/** What to draw, in order. */
export function drawn(marks: readonly Mark[]): ({ color: string; path: string } | { color: string; at: Point; label: string })[] {
  let dots = 0
  return marks.map((m) => (isDot(m) ? { color: m.color, at: m.points[0], label: String(++dots) } : { color: m.color, path: trace(m.points) }))
}
/** The biggest place for a picture inside another one. */
export function fit(picture: { width: number; height: number }, room: { width: number; height: number }): Box {
  const by = Math.min(room.width / picture.width, room.height / picture.height), width = picture.width * by, height = picture.height * by
  return { x: (room.width - width) / 2, y: (room.height - height) / 2, width, height }
}
