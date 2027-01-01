// Making a new app's files, and adding it to the two lists.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

/** A folder name for an app: lowercase letters only. */
export const folderFor = (name) => name.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase().slice(0, 24)

/** The words JavaScript keeps for itself, and folders that mean something here. */
const TAKEN = new Set('everything ask builder versions keep connect index rules apps new class default delete export function import return switch this var let const void while with yield enum null true false in do if for try case else static super package public private interface await async typeof throw catch finally break continue debugger extends implements protected'.split(' '))

/** The bundle ID an app gets when it is built alone. */
export const bundleFor = (name) => `app.${folderFor(name)}.q7m4x2`
/** Whether an app can be made under this name. */
export const canBe = (name) => folderFor(name).length >= 2 && !TAKEN.has(folderFor(name))

const card = (name, folder) => ({ name, folder, symbol: 'sparkles', color: '#5546c8', open: `/${folder}`, bundleIdentifier: bundleFor(folder) })

const files = (name, folder) => ({
  [`src/apps/${folder}/app.json`]: `${JSON.stringify(card(name, folder), null, 2)}\n`,
  [`src/apps/${folder}/core.ts`]: `/** Everything the app remembers. */
export interface Data {
  title: string
}
export const empty: Data = { title: '' }
`,
  [`src/apps/${folder}/ai.ts`]: `import { action, type AppRules } from '../../kit/actions'
import { empty, type Data } from './core'

/** What an AI can see here, and every change it may make. */
export const rules: AppRules<Data> = {
  about: ${JSON.stringify(`${name}, a new app.`)},
  examples: [],
  actions: {
    set_title: action('Changes the title at the top.', { title: { kind: 'text', about: 'The new title.', needed: true } }, (d: Data, { title }) => ({ ...d, title })),
  },
  setup: (d) => d,
  outcome: (d) => (d.title ? \`The title is "\${d.title}".\` : 'It has no title yet.'),
  lines: (a, b) => (a.title === b.title ? [] : [{ what: 'Title', was: a.title, now: b.title || 'None' }]),
  restore: (before) => (d) => ({ ...d, title: before.title }),
  shares: 'the title',
}

export const fresh = (d: Data) => JSON.stringify(d) === JSON.stringify(empty)
`,
  [`src/apps/${folder}/store.ts`]: `import { saved } from '../../kit/saved'
import { empty, type Data } from './core'

export const store = saved<Data>('${folder}', empty)
`,
  [`src/apps/${folder}/app.ts`]: `import type { App } from '../../kit/app'
import { fresh, rules } from './ai'
import about from './app.json'
import type { Data } from './core'
import { store } from './store'

export const ${folder} = {
  ...(about as Pick<App, 'name' | 'folder' | 'symbol' | 'color' | 'open'>),
  ...rules,
  store,
  apart: [],
  leaveOut: [],
  fresh,
  example: () => false,
  page: true,
} satisfies App<Data>
`,
  [`src/apps/${folder}/Page.tsx`]: `import { useStore } from '../../kit/store'
import { Body, Opening, Screen } from '../../kit/ui'
import { store } from './store'

export default function Page() {
  const { title } = useStore(store)
  return (
    <Screen>
      <Opening>{title || ${JSON.stringify(name)}}</Opening>
      <Body soft>Nothing here yet.</Body>
    </Screen>
  )
}
`,
  [`src/app/${folder}/index.tsx`]: `import Page from '../../apps/${folder}/Page'
import { AppBar } from '../../kit/nav'

export default function Route() {
  return (
    <>
      <Page />
      <AppBar />
    </>
  )
}
`,
  [`src/app/${folder}/_layout.tsx`]: `export { AppLayout as default } from '../../kit/AppLayout'
export { Trouble as ErrorBoundary } from '../../kit/Trouble'
`,
})

/** Adds an app to `index.ts` and `rules.ts`, unless it is there. One that got another name is listed under that. */
export function register(root, folder) {
  const { name } = JSON.parse(readFileSync(join(root, `src/apps/${folder}/app.json`), 'utf8'))
  const key = /^[A-Za-z]\w*$/.test(name) ? name : JSON.stringify(name)
  const change = (file, line, list, again = (t) => t) => {
    const path = join(root, 'src/apps', file), text = readFileSync(path, 'utf8')
    if (text.includes(`'./${folder}/`)) {
      const now = again(text)
      if (now !== text) writeFileSync(path, now)
      return
    }
    const at = text.lastIndexOf('\nimport ') + 1, end = text.indexOf('\n', at) + 1
    const next = list(text.slice(0, end) + line + text.slice(end))
    if (!next.includes(line) || next === text.slice(0, end) + line + text.slice(end)) throw new Error(`${file} has no list to add to`)
    writeFileSync(path, next)
  }
  change('index.ts', `import { ${folder} } from './${folder}/app'\n`, (t) => t.replace(/(const all: App\[\] = \[[^\]]*)\]/, `$1, ${folder}]`))
  change('rules.ts', `import { rules as ${folder} } from './${folder}/ai'\n`, (t) => t.replace(/(rules: Record<string, AppRules> = \{[^}]*?)\s*\}/, `$1, ${key}: ${folder} }`),
    (t) => t.replace(new RegExp(`([{,]\\s*)(?:"[^"]*"|\\w+): ${folder}(?=\\s*[,}])`), (_, before) => `${before}${key}: ${folder}`))
}

export function create(root, name) {
  const folder = folderFor(name)
  if (folder.length < 2) throw new Error('The name needs at least two letters.')
  if (!canBe(name)) throw new Error(`An app can't be called ${name}. Try another name.`)
  if (existsSync(join(root, 'src/apps', folder))) throw new Error(`There already is an app called ${name}.`)
  for (const [path, text] of Object.entries(files(name.trim(), folder))) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
  }
  register(root, folder)
  return folder
}

/** What an app with many pages and something to protect says about changing it here, such as Bucketwise. Null for every other app. */
export const trialOf = (root, folder) => {
  try { return JSON.parse(readFileSync(join(root, 'src/apps', folder, 'app.json'), 'utf8')).trial ?? null } catch { return null }
}
/** All that belongs to an app. Its steps in the iPhone test belong to it too, when it says so. */
export const ownOf = (root, folder) => [`src/apps/${folder}`, `src/app/${folder}`, ...(trialOf(root, folder)?.tour ?? []).map((t) => `.maestro/tour/${t}.yaml`)]

/** Every app the builder can open: the ones made the way `APPS.md` says, and those with `trial`. */
export const list = (root) =>
  readdirSync(join(root, 'src/apps')).filter((f) => f !== 'builder' && (existsSync(join(root, 'src/apps', f, 'Page.tsx')) || trialOf(root, f))).map((f) => {
    const { name, folder, symbol, color } = JSON.parse(readFileSync(join(root, 'src/apps', f, 'app.json'), 'utf8'))
    return { name, folder, symbol, color, ...(trialOf(root, f) && { trial: true }) }
  })
