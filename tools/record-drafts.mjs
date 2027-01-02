// Writes .maestro/drafts.json: real drafts, packed the way the builder's server does it, for the iPhone test to show.
// The Macs that run that test have no packages installed, so they can't pack any. Run it again after a change to the packer.
// With --many it writes .maestro/many.json instead: Bucketwise, which has many pages. The iPhone workflow does that by itself for each run.
import { cpSync, mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { create } from '../builder/apps.mjs'
import { standin } from '../builder/standin.mjs'
const { pack, packPages } = createRequire(import.meta.url)('../builder/pack.cjs')
const here = resolve(import.meta.dirname, '..'), root = mkdtempSync(join(tmpdir(), 'drafts-'))
mkdirSync(join(root, 'src'))
for (const d of ['src/apps', 'src/kit', 'src/app', 'tsconfig.json', 'package.json']) cpSync(join(here, d), join(root, d), { recursive: true })
symlinkSync(join(here, 'node_modules'), join(root, 'node_modules'))
const many = process.argv.includes('--many'), folder = many ? 'bucketwise' : create(root, 'Plants'), drafts = { [many ? 'whole' : 'new']: pack(root, folder) }
const say = (text) => new Promise((good) => standin({ cwd: root, folder }, { doing() {}, saved() {}, heard() {}, say() {}, part() {}, full() {}, end: good }).say(text))
if (many) {
  await say('Change the month')
  drafts.month = pack(root, folder)
  rmSync(root, { recursive: true, force: true })
  writeFileSync(join(here, '.maestro/many.json'), JSON.stringify(drafts))
  process.exit()
}
for (const [name, text] of [['words', 'words are Water the fern'], ['counter', 'Add a counter'], ['broken', 'Break it'], ['personal', 'Use my things'], ['widget', 'Put it on my Home Screen'], ['friends', 'Show my friends']]) { await say(text); drafts[name] = pack(root, folder) }
await say('Draw two ideas')
// How they look in the list, as the server sends them.
const pages = Object.entries(packPages(root, folder).pages).map(([id, p]) => ({ id, ...p }))
rmSync(root, { recursive: true, force: true })
writeFileSync(join(here, '.maestro/drafts.json'), `${JSON.stringify(drafts, null, 1)}\n`)
writeFileSync(join(here, '.maestro/pages.json'), `${JSON.stringify(pages, null, 1)}\n`)
