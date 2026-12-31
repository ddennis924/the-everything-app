import type { Ears, On } from './ears'

let on: On | null = null, timers: ReturnType<typeof setTimeout>[] = []
const later = (ms: number, f: (on: On) => void) => timers.push(setTimeout(() => { if (on) f(on) }, ms))
/** Hears one wish, said with a pause in the middle, and then silence. Nothing goes until send is pressed. */
export const standIn: Ears = {
  allowed: async () => true,
  async start(o) {
    on = o
    timers = []
    later(2500, (o) => { o.loud(0.6); o.words('Add', false) })
    later(3000, (o) => { o.loud(0.9); o.words('Add a', false) })
    later(5000, (o) => { o.loud(0.4); o.words('Add a counter', false) })
    later(5400, (o) => { o.loud(0); o.words('Add a counter.', false) })
  },
  settle: async () => on?.words('Add a counter.', true),
  tidy: async () => '',
  stop() { on = null; timers.forEach(clearTimeout) },
}
