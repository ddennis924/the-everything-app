import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, normalize } from 'node:path'
import { beforeEach, expect, it, vi } from 'vitest'
import { accept, asking, show, takeBack } from '../ask/ask'
import { askable } from '../ask/apps'
import { own } from '../ask/own'
import { NOT_FOR_APPS, TOOLBOX } from '../kit/toolbox'
import { offered, offering } from '../kit/offering'
import { frames, ready } from '../kit/widgetData'
import { apps } from './index'
import { rules } from './rules'

/** Every file under a folder with the files of ours that it imports. Tests may reach further. */
const imports = (folder: string): [file: string, uses: string][] =>
  readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.')).flatMap((f) => {
    const file = join(folder, f)
    return [...readFileSync(file, 'utf8').matchAll(/(?:from|import|require)\s*\(?\s*'(\.[^']+)'/g)].map((m): [string, string] => [file, normalize(join(dirname(file), m[1]))])
  })
const outside = (from: string, allowed: string[]) => imports(from).filter(([, uses]) => !allowed.some((a) => uses === a || uses.startsWith(`${a}/`)))

it('keeps every app able to stand alone', () => {
  expect(imports('src/apps/bucketwise').length).toBeGreaterThan(20)
  for (const { folder } of apps) {
    const mine = [`src/apps/${folder}`, `src/app/${folder}`, 'src/kit']
    for (const from of mine.slice(0, 2)) expect(outside(from, mine)).toEqual([])
  }
  expect(outside('src/kit', ['src/kit'])).toEqual([])
})
it('keeps an app made the way of APPS.md to its own folder, the kit and the toolbox', () => {
  for (const { folder } of apps.filter((a) => existsSync(`src/apps/${a.folder}/Page.tsx`))) {
    expect(folder).toMatch(/^[a-z]+$/)
    for (const f of readdirSync(`src/apps/${folder}`, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.'))) {
      const code = readFileSync(`src/apps/${folder}/${f}`, 'utf8').replace(/import type [^\n]+/g, '')
      const uses = [...code.matchAll(/(?:from|import|require)\s*\(?\s*['"]([^'"]+)['"]/g)].map((m) => m[1])
      expect(uses.filter((u) => !u.startsWith('.') && !(TOOLBOX as readonly string[]).includes(u)), f).toEqual([])
      expect(uses.filter((u) => NOT_FOR_APPS.some((n) => u.endsWith(`kit/${n}`))), f).toEqual([])
      expect(code, f).not.toMatch(/\b(globalThis|NativeModules|TurboModuleRegistry|requireNativeModule|eval|WebView)\b|\bFunction\s*\(|\.constructor\b/)
      for (const [, key] of code.matchAll(/\bsaved(?:<[^(]*>)?\(\s*([^,]*)/g)) expect(key, f).toMatch(new RegExp(`^'${folder}(\\.[a-z.]+)?'$`))
    }
  }
})
it('leaves out what a browser can do and the iPhone can not', () => {
  // With `toSorted`, a piece of an app worked in a browser and in every test, and stayed away on an iPhone.
  for (const f of readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.'))) expect(readFileSync(`src/${f}`, 'utf8'), f).not.toMatch(/\.toSorted\(/)
})
it('keeps keys, the bank and the internet in the files the builder may not change', () => {
  expect(apps.some((a) => a.trial)).toBe(true)
  for (const { folder, trial } of apps.filter((a) => a.trial)) {
    const { held, tour } = trial!
    for (const f of [...held, ...tour.map((t) => `.maestro/tour/${t}.yaml`)]) expect(existsSync(f), f).toBe(true)
    // Without these, a change made there could take its own rules away.
    for (const f of ['app.json', 'app.ts', 'store.ts', 'trial.ts']) expect(held).toContain(`src/apps/${folder}/${f}`)
    for (const from of [`src/apps/${folder}`, `src/app/${folder}`]) for (const f of readdirSync(from, { recursive: true, encoding: 'utf8' }).filter((x) => /\.tsx?$/.test(x)).map((x) => `${from}/${x}`)) {
      if (/\.test\.|\/pages\//.test(f) || held.some((h) => f === h || (h.endsWith('/') && f.startsWith(h)))) continue
      const code = readFileSync(f, 'utf8').replace(/import type [^\n]+/g, ''), uses = [...code.matchAll(/(?:\bfrom|\bimport|\brequire)\s*\(?\s*['"]([\w@./()-]+)['"]/g)].map((m) => m[1])
      expect(uses.filter((u) => !u.startsWith('.') && !(TOOLBOX as readonly string[]).includes(u) && !/^expo-router(\/(react-navigation|native-tabs))?$/.test(u)), f).toEqual([])
      expect(uses.filter((u) => NOT_FOR_APPS.some((n) => u.endsWith(`kit/${n}`))), f).toEqual([])
      expect(code, f).not.toMatch(/\b(fetch|XMLHttpRequest|WebSocket|EventSource|globalThis|NativeModules|TurboModuleRegistry|requireNativeModule|eval|WebView)\b(?!:)|\bFunction\s*\(|\.constructor\b/)
    }
  }
})
it('stays the same app to Apple and to Expo, so a new version updates the one on the phone', () => {
  const { expo } = JSON.parse(readFileSync('app.json', 'utf8'))
  // Another bundle ID is a second app beside this one, without its data. Another project or channel, and updates no longer arrive.
  expect([expo.ios.bundleIdentifier, expo.slug, expo.updates.url.split('/').pop(), expo.updates.requestHeaders['expo-channel-name']]).toEqual(['app.everything.q7m4x2', 'everything', expo.extra.eas.projectId, 'main'])
  const ids = apps.map((a) => JSON.parse(readFileSync(`src/apps/${a.folder}/app.json`, 'utf8')).bundleIdentifier)
  expect(new Set([expo.ios.bundleIdentifier, ...ids]).size).toBe(ids.length + 1)
})
it('keeps the wrapper from knowing any one app', () => {
  const names = apps.map((a) => a.folder), inside = (path: string) => names.some((n) => path.startsWith(`src/apps/${n}`) || path.startsWith(`src/app/${n}`))
  for (const from of ['src/ask', 'src/server', 'src/app']) expect(imports(from).filter(([file, uses]) => !inside(file) && inside(uses))).toEqual([])
})
it('gives an AI every app, on the phone and on the server', () => {
  expect(Object.keys(rules)).toEqual(apps.map((a) => a.name))
  for (const a of apps) {
    expect(askable[a.name].actions).toBe(rules[a.name].actions)
    expect(JSON.parse(readFileSync(`src/apps/${a.folder}/app.json`, 'utf8'))).toMatchObject({ name: a.name, folder: a.folder, bundleIdentifier: expect.stringMatching(/^[a-z0-9.]+$/) })
  }
})
it('has every widget an app made', async () => {
  for (const a of apps.filter((x) => existsSync(`src/apps/${x.folder}/widgets.ts`))) {
    expect(a.widgets, `${a.folder}/app.ts has to name the widgets from widgets.ts`).toBe((await import(`./${a.folder}/widgets.ts`)).widgets)
    expect(ready({ app: a.folder, name: a.name, widgets: a.widgets!, data: a.store.get(), link: () => '' }, frames(393), (e) => { throw e })).toHaveLength(Object.keys(a.widgets!).length)
  }
})
it('has everything an app uses of another one, and nothing of one with something to protect', async () => {
  for (const a of apps.filter((x) => x.offers || existsSync(`src/apps/${x.folder}/offers.ts`))) {
    expect(a.trial, `${a.folder} holds something to protect, so it offers nothing`).toBe(undefined)
    expect(a.offers, `${a.folder}/app.ts has to name the offers from offers.ts`).toBe((await import(`./${a.folder}/offers.ts`)).offers)
    for (const [name, o] of Object.entries(a.offers!)) {
      expect(name).toMatch(/^[a-z]\w*$/)
      expect(o.about, `${a.folder}/${name} needs an about`).toBeTruthy()
      if ('give' in o) expect(JSON.stringify(o.give(a.store.get())), `${a.folder}/${name} has to give plain data`).toBeTypeOf('string')
    }
  }
  for (const { folder } of apps) for (const from of [`src/apps/${folder}`, `src/app/${folder}`]) for (const f of readdirSync(from, { recursive: true, encoding: 'utf8' }).filter((x) => /\.tsx?$/.test(x) && !/\.test\.|^pages\//.test(x))) {
    for (const [, kind, of] of readFileSync(`${from}/${f}`, 'utf8').matchAll(/(<Piece\b[^>]*?\sof=|\buseGiven(?:<[^(]*>)?\()\{?['"]([^'"]+)['"]/g)) {
      const found = offered(offering.get(), of)
      expect(found, `${from}/${f} uses ${of}, which that app doesn't offer. If it was made in the Builder, that app has to be kept first`).not.toBe(null)
      expect(kind.startsWith('<') ? 'show' : 'give', `${from}/${f} uses ${of}`).toSatisfy((k: string) => k in found!.offer)
    }
  }
})
it('has something to say on every tile, also before you start', () => {
  for (const a of apps.filter((x) => x.front)) {
    const says = a.front!(a.store.get(), new Date(2027, 0, 2, 12))
    expect(says.line, a.name).not.toBe('')
    expect(says.pictures?.length ?? 0).toBeLessThanOrEqual(3)
  }
  for (const a of apps.filter((x) => existsSync(`src/apps/${x.folder}/front.ts`))) expect(a.front, `${a.folder}/app.ts has to name the front from front.ts`).toBeDefined()
})
it('gives every app a name and a bundle ID of its own, apart from Everything', () => {
  for (const ids of [apps.map((a) => a.name), apps.map((a) => JSON.parse(readFileSync(`src/apps/${a.folder}/app.json`, 'utf8')).bundleIdentifier as string)]) expect(new Set([...ids, 'Everything', 'app.everything.q7m4x2']).size).toBe(ids.length + 2)
})
it("lets the server answer with what an app sends it, without what stays on the phone", () => {
  for (const a of apps) {
    const sent = Object.fromEntries(Object.entries(a.store.get() as object).filter(([k]) => !a.leaveOut.includes(k)))
    for (const works of [a.setup, a.outcome, (d: object) => a.lines(d, d)]) expect(() => works(sent), a.name).not.toThrow()
  }
})
it('builds one app without the others', async () => {
  vi.stubEnv('EXPO_PUBLIC_ONLY', 'bucketwise')
  vi.resetModules()
  expect((await import('./index')).apps.map((a) => a.name)).toEqual(['Bucketwise'])
  const config = (await import('../../app.config')).default, { expo } = JSON.parse(readFileSync('app.json', 'utf8'))
  expect(config({ config: expo } as never)).toMatchObject({ name: 'Bucketwise', scheme: 'bucketwise', ios: { bundleIdentifier: 'app.bucketwise.q7m4x2', supportsTablet: false } })
  vi.unstubAllEnvs()
  expect(config({ config: expo } as never)).toBe(expo)
})

beforeEach(() => own.set(() => ({ details: true })))
it("changes the wrapper's own settings from Ask, only once you accept", () => {
  show(JSON.stringify({ changes: [{ app: 'Everything', do: 'set_details', with: { allowed: false } }] }), 'From a link')
  const [turn] = asking.get().turns
  expect(own.get().details).toBe(true)
  accept(turn)
  expect(own.get().details).toBe(false)
  takeBack(asking.get().turns[0])
  expect(own.get().details).toBe(true)
})
