/** Where the chat goes when you let go of it: 'closed', its lower height or its full one.
 * `at` is how much of it shows, `speed` is points a second, down is more than 0. `from` is where it was when you took hold.
 * It always goes on the way you moved it. It only goes back after a move too small to mean anything. */
export function lands(from: number, at: number, speed: number, half: number, most: number): 'closed' | 'half' | 'tall' {
  'worklet'
  const SMALL = 32, FLICK = 250, moved = from - at
  // A flick counts however short it is.
  const way = Math.abs(speed) > FLICK ? Math.sign(speed) : Math.abs(moved) > SMALL ? Math.sign(moved) : 0
  // How far it would roll on by itself, so a hard flick closes it from any height.
  const to = at - speed * 0.2
  if (way > 0) return at <= half + 1 || to < half - 60 ? 'closed' : 'half'
  if (way < 0) return at < half - 1 ? 'half' : 'tall'
  return from > half + 1 ? 'tall' : 'half'
}
