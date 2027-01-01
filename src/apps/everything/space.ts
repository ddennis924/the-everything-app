// Where everyone floats. You are at 0, 0. Close is the same distance all around you, and far away is the edge of the screen.

export interface Room { w: number; h: number; /** What lies over the edges. */ top: number; bottom: number }

/** How far a friend's middle is from yours when you couldn't be closer. */
export const INNER = 90
export const ME = 48

/** How far it is to the edge in one direction. */
export function outer(angle: number, { w, h, top, bottom }: Room): number {
  'worklet'
  const a = Math.max(INNER + 40, w / 2 - 34), b = Math.max(INNER + 40, (h - top - bottom) / 2 - 36)
  return (a * b) / Math.hypot(b * Math.cos(angle), a * Math.sin(angle))
}
export function spot(close: number, angle: number, edge: number) {
  'worklet'
  const far = INNER + (1 - close) * (edge - INNER)
  return { x: Math.cos(angle) * far, y: Math.sin(angle) * far }
}
/** Closer is bigger, too. */
export function radius(close: number, crowd: number) {
  'worklet'
  return (25 + 21 * close) * crowd
}
/** With many friends, everyone is a little smaller. */
export const crowdOf = (n: number) => Math.min(1, Math.max(0.55, Math.sqrt(14 / Math.max(1, n))))

/** The other way around: what a place on the map means. */
export function whereIs(x: number, y: number, room: Room) {
  const angle = Math.atan2(y, x), edge = outer(angle, room)
  return { angle, close: Math.min(0.94, Math.max(0.02, 1 - (Math.hypot(x, y) - INNER) / (edge - INNER))) }
}

/** Turns friends away from each other until nobody lies on top of someone else. How far they are never changes. */
export function settle(all: { id: number; angle: number; close: number; /** Only when it isn't the usual size. */ r?: number }[], room: Room): Map<number, number> {
  const crowd = crowdOf(all.length), now = all.map((f, i) => ({ ...f, r: f.r ?? radius(f.close, crowd), angle: f.angle + i * 1e-4 }))
  for (let round = 0; round < 90; round++) {
    let moved = false
    const at = now.map((f) => spot(f.close, f.angle, outer(f.angle, room)))
    for (let i = 0; i < now.length; i++) for (let j = i + 1; j < now.length; j++) {
      const a = now[i], b = now[j], apart = Math.hypot(at[i].x - at[j].x, at[i].y - at[j].y), need = a.r + b.r + 20 * crowd
      if (apart >= need) continue
      moved = true
      const way = Math.sin(b.angle - a.angle) >= 0 ? 1 : -1, push = ((need - apart) * 0.3) / Math.max(INNER, Math.hypot(at[i].x, at[i].y))
      a.angle -= way * push
      b.angle += way * push
    }
    if (!moved) break
  }
  return new Map(now.map((f) => [f.id, f.angle]))
}
