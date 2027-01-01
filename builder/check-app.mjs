// The quick check Claude runs while it builds one app: types, the app's tests, the rules every app keeps, and what the phone reads before it runs a draft.
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
const folder = process.argv[2] ?? ''
if (!/^[a-z]+$/.test(folder)) throw new Error('Name the app’s folder.')
const { pack, packPages } = createRequire(import.meta.url)('./pack.cjs')
try { pack(process.cwd(), folder) } catch (e) { console.log(e.message); process.exit(1) }
const { bad: pages } = packPages(process.cwd(), folder)
if (pages.length) { console.log(pages.join('\n')); process.exit(1) }
const bad = [['tsc', '--noEmit'], ['vitest', 'run', `src/apps/${folder}`, 'src/apps/apps.test.ts', 'src/apps/builder/drafts.test.ts', '--passWithNoTests']].map((a) => spawnSync('npx', a, { stdio: 'inherit' }).status).some(Boolean)
if (!bad) console.log('All good.')
process.exit(bad ? 1 : 0)
