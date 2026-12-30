import { readFileSync } from 'node:fs'
import { rules } from '../src/apps/rules'
import { linesOf, make, Unclear, type Apps, type Step } from '../src/kit/actions'
import { createStore } from '../src/kit/store'

// Tries changes on a copy of an app's data, by the phone's own rules. Run it with try-changes.sh. It sends and saves nothing.

const [data, changes] = process.argv.slice(2).map((file) => JSON.parse(readFileSync(file, 'utf8')))
// The data is one app's, so the changes are too.
const name = (changes as Step[])[0]?.app ?? '', apps: Apps = rules[name] ? { [name]: { ...rules[name], store: createStore(data) } } : {}
let wrong = 0
for (const step of changes as Step[]) {
  const what = `${step.do} ${JSON.stringify(step.with)}`
  try {
    // Changes from the server have to use full names, so this does too.
    const lines = linesOf(apps, [step], true)
    make(apps, [step])
    console.log(`ok     ${what}`)
    for (const l of lines) console.log(`       ${l.what}: ${l.was ? `${l.was} -> ` : ''}${l.now}`)
    if (!lines.length) console.log('       It is already set up that way.')
  } catch (e) {
    if (!(e instanceof Unclear)) throw e
    wrong++
    console.log(`WRONG  ${what}\n       ${e.message}`)
  }
}
console.log(`\n${changes.length - wrong} of ${changes.length} changes fit.`)
for (const app of Object.values(apps)) console.log(`${name}: ${app.outcome(app.store.get())}`)
process.exitCode = wrong ? 1 : 0
