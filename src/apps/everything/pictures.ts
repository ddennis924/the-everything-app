import { useEffect } from 'react'
import { createStore, useStore } from '../../kit/store'
import type { Job } from './worlds'

// Pictures are made once each time the app starts, one after the other and a few milliseconds at a time, so nothing waits for them.

const made = createStore<Record<string, string>>({}), asked = new Set<string>(), waiting: [string, () => Job][] = []
const now: { job: Job | null; name: string; at: number } = { job: null, name: '', at: 0 }

function work() {
  if (!now.job) {
    const next = waiting.shift()
    if (!next) return
    now.name = next[0]
    now.job = next[1]()
    now.at = 0
  }
  const start = Date.now(), { job, name } = now
  while (now.at < job.steps && Date.now() - start < 7) job.step(now.at++)
  if (now.at >= job.steps) {
    const done = job.done()
    now.job = null
    made.set((was) => ({ ...was, [name]: done }))
  }
  setTimeout(work, 9)
}

/** A picture by its name. Nothing yet while it is being made. */
export function usePicture(name: string, make: () => Job): string | undefined {
  const all = useStore(made)
  useEffect(() => {
    if (asked.has(name)) return
    asked.add(name)
    waiting.push([name, make])
    if (waiting.length === 1 && !now.job) setTimeout(work, 30)
  }, [name]) // eslint-disable-line react-hooks/exhaustive-deps
  return all[name]
}
