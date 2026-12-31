import type { Voice } from './voice'

let timer: ReturnType<typeof setTimeout> | undefined, quiet = () => {}
/** A browser is only for a quick look, so it makes no sound. It takes as long as the sound would. */
export const voice: Voice = {
  allowed: async () => true,
  start: async (_rate, on) => { quiet = on.quiet },
  play: () => { clearTimeout(timer); timer = setTimeout(() => quiet(), 2500) },
  hush: () => { clearTimeout(timer); quiet() },
  mute() {},
  stop: () => clearTimeout(timer),
}
