import { exampleData } from './example'
import { store } from './store'

/** What the builder tries changes on: the made-up household, unless you already started something else there. It never has your own. */
export default function trial() {
  const { example, items, goals, profile } = store.get()
  if (!example && !items.length && !goals.length && !profile.jobs.length) store.set(exampleData)
}
