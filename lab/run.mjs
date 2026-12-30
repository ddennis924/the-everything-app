// Sends drafts to the page, one after another, and writes down what happened.
//   PHONE=<id> node lab/run.mjs      on a simulated iPhone
//   LAB_WEB=http://… node lab/run.mjs   in a browser, for a quick look
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { Server: WebSocketServer } = require('ws')
const { pack } = require('./pack.cjs')
const out = 'lab-out', APP = 'app.everything.q7m4x2', web = process.env.LAB_WEB, id = process.env.PHONE
mkdirSync(out, { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const lines = [], note = (t) => (lines.push(t), console.log(t), writeFileSync(`${out}/results.txt`, lines.join('\n') + '\n'))

let page
const sim = (...a) => { try { return execFileSync('xcrun', ['simctl', ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) } catch (e) { return String(e.stderr || e) } }
const phone = web
  ? {
      start: async () => {
        const { chromium } = require('playwright')
        phone.browser ??= await chromium.launch()
        phone.ctx ??= await phone.browser.newContext({ viewport: { width: 402, height: 874 } })
        page = await phone.ctx.newPage(); page.on('pageerror', (e) => console.log('  page:', e.message.slice(0, 150))); await page.goto(web)
      },
      stop: async () => { await Promise.race([page?.close(), wait(3000)]) },
      shot: (n) => page.screenshot({ path: `${out}/${n}.png` }),
      done: () => phone.browser.close(),
    }
  : {
      start: async () => { sim('launch', id, APP) },
      stop: async () => { sim('terminate', id, APP) },
      shot: async (n) => { sim('io', id, 'screenshot', `${out}/${n}.png`) },
      done: async () => {},
    }

let socket, waiting = []
const server = new WebSocketServer({ port: 4700 })
server.on('connection', (ws) => {
  socket = ws
  ws.on('close', () => { if (socket === ws) socket = null })
  ws.on('message', (d) => {
    const m = JSON.parse(String(d))
    if (process.env.LOUD) console.log('  <', JSON.stringify(m).slice(0, 200))
    waiting = waiting.filter((w) => !(w.ok(m) && (w.done({ ...m, here: Date.now() }), true)))
  })
})
/** The next message that fits, or null when it takes too long. */
const next = (ok, ms = 8000) => new Promise((r) => { const w = { ok, done: (m) => (clearTimeout(t), r(m)) }; const t = setTimeout(() => ((waiting = waiting.filter((x) => x !== w)), r(null)), ms); waiting.push(w) })
const tell = (m) => socket?.send(JSON.stringify(m))
const alive = async () => { const p = next((m) => m.type === 'pong', 4000); tell({ type: 'ping' }); return !!(await p) }
const open = async () => { const p = next((m) => m.type === 'open', 60000); await phone.start(); return p }

const first = readFileSync('lab/drafts/bingo/index.tsx', 'utf8')
const change = (src, ...pairs) => pairs.reduce((s, [a, b]) => { if (!s.includes(a)) throw new Error(`Not in the draft: ${a}`); return s.replaceAll(a, b) }, src)
const star = 'M25 3l6.6 14.4 15.6 1.8-11.6 10.7 3.2 15.5L25 37.6 11.2 45.4l3.2-15.5L2.8 19.2l15.6-1.8z'
const V = [['Make my bingo board an app', first]]
const then = (words, ...pairs) => V.push([words, change(V.at(-1)[1], ...pairs)])
then('Bigger stamps, please', ['width="70%" height="70%"', 'width="100%" height="100%"'])
then('Make the stamp a red heart', [star, 'M25 44C5 30 4 20 8 13c4-7 13-6 17 1 4-7 13-8 17-1 4 7 3 17-17 31z'], ['#d9a21b', '#c43d2b'])
then('Give it a night look', ["PAPER = '#fbf3e4'", "PAPER = '#1d2440'"], ["INK = '#2b2928'", "INK = '#f4ecd8'"], ["FAINT = '#d9cdb8'", "FAINT = '#4a5278'"])
then('Round squares', ['borderRadius: 4, alignItems', 'borderRadius: 40, alignItems'])
then('Back to paper, and gold stars again', ["'#1d2440'", "'#fbf3e4'"], ["INK = '#f4ecd8'", "INK = '#2b2928'"], ["'#4a5278'", "'#d9cdb8'"], ['M25 44C5 30 4 20 8 13c4-7 13-6 17 1 4-7 13-8 17-1 4 7 3 17-17 31z', star], ['fill="#c43d2b"', 'fill="#d9a21b"'], ['borderRadius: 40, alignItems', 'borderRadius: 4, alignItems'])

let n = 0
const give = async (me, code, ai = 'Done.', label = `d${++n}`) => {
  const seen = next((m) => m.id === label && (m.type === 'seen' || m.type === 'failed')), got = next((m) => m.id === label && m.type === 'got'), loaded = next((m) => m.id === label && (m.type === 'loaded' || m.type === 'failed')), drawn = next((m) => m.id === label && (m.type === 'drawn' || m.type === 'failed'))
  const sent = Date.now()
  tell({ type: 'draft', id: label, me, ai, code })
  const end = await seen
  if (!end) return { sent, end: null }
  if (end.type === 'failed') return { sent, end }
  return { sent, end, got: (await got).at - sent, loaded: (await loaded).at - sent, drawn: (await drawn).at - sent, seen: end.at - sent }
}

const start = await open()
if (!start) { note('The page never opened.'); await phone.shot('never-opened'); process.exit(1) }
note('The page opened.')
let film
if (!web) { film = spawn('xcrun', ['simctl', 'io', id, 'recordVideo', '--codec', 'h264', '--force', `${out}/in-place.mp4`], { stdio: 'ignore' }); await wait(2500) }

note('\nChanges in place (milliseconds from ready-to-send to on screen)')
const times = []
for (const [i, [me, src]] of V.entries()) {
  const a = Date.now(), code = pack(src), packed = Date.now() - a
  tell({ type: 'chat', me, ai: 'Changing it…' }); await wait(900)
  const r = await give(me, code)
  if (i === 1) { tell({ type: 'keep', key: 'done', value: [0, 6, 7] }); await wait(500) }
  if (i === 3) { tell({ type: 'keep', key: 'done', value: [0, 6, 7, 5, 4] }); await wait(500) }
  note(r.end?.type === 'seen' ? `${me}: packed ${packed}, arrived ${r.got}, loaded ${r.loaded}, drawn ${r.drawn}, on screen ${r.seen}` : `${me}: ${JSON.stringify(r)}`)
  if (r.seen) times.push(r.seen)
  await wait(1500); await phone.shot(`${i + 1}`)
}
const kept = next((m) => m.type === 'kept'); tell({ type: 'read', key: 'done' }); const k = await kept
note(`Stamps after ${V.length} versions: ${JSON.stringify(k?.value)}. The page had been open for ${k?.secs} seconds, without a restart.`)
if (film) { film.kill('SIGINT'); await wait(3000) }

// The same again quickly, for a fair number. And a much bigger app.
for (let i = 0; i < 20; i++) { const r = await give('Again', pack(V[i % 2 ? 5 : 2][1])); if (r.seen) times.push(r.seen); await wait(300) }
times.sort((a, b) => a - b)
note(`${times.length} changes: half within ${times[times.length >> 1]}, the slowest ${times.at(-1)}`)
const big = first + Array.from({ length: 80 }, (_, i) => first.slice(first.indexOf('function Square'), first.indexOf('const s = ')).replace('export default ', '').replace(/\b(Square|Bingo)\b/g, `$1${i}`)).join('\n')
{ const a = Date.now(), code = pack(big), p = Date.now() - a, r = await give('A much bigger app', code); note(`An app of ${Math.round(code.length / 1024)} KB: packed ${p}, on screen ${r.seen ?? JSON.stringify(r)}`) }
{ const p = next((m) => m.type === 'reach'); tell({ type: 'reach' }); note(`What a draft can find without asking: ${JSON.stringify(await p)}`) }

note('\nBroken drafts')
const wrap = (body, before = '') => `import { Text, View } from 'react-native'\nimport { useEffect, useState } from 'react'\nimport Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated'\nimport Svg, { Path } from 'react-native-svg'\n${before}\nexport default function Bad() {\n${body}\n}`
const box = 'return <View style={{ padding: 20 }}><Text>A broken draft</Text></View>'
const bad = {
  'Code that is cut off': { raw: 'return {default: function(' },
  'A forbidden tool': { src: `import * as S from 'expo-secure-store'\nexport default () => { S.getItem('x'); return null }` },
  'Fails while drawing': { src: wrap('const x: any = null; return <Text>{x.name}</Text>') },
  'Fails in a timer': { src: wrap(`useEffect(() => { setTimeout(() => { throw new Error('timer') }, 300) }, []); ${box}`), late: true },
  'Fails in a promise': { src: wrap(`useEffect(() => { Promise.reject(new Error('promise')) }, []); ${box}`), late: true },
  'Redraws forever': { src: wrap(`const [n, set] = useState(0); set(n + 1); ${box}`) },
  'Redraws forever, slowly': { src: wrap(`const [n, set] = useState(0); useEffect(() => { set(n + 1) }); return <Text>{n}</Text>`), late: true },
  'Text in the wrong place': { src: wrap(`return <View>{'loose words' as any}</View>`), late: true },
  'A drawing that makes no sense': { src: wrap(`return <Svg width={100} height={100}><Path d="M banana 3 L" fill="notacolor" /></Svg>`), late: true },
  'A size that makes no sense': { src: wrap(`return <View style={{ width: NaN, height: 'wide' as any, transform: [{ scale: NaN }] }}><Text style={{ fontSize: -4 }}>x</Text></View>`), late: true },
  'An animation that fails': { src: wrap(`const v = useSharedValue<any>(null); const a = useAnimatedStyle(() => ({ opacity: v.value.nope.x })); return <Animated.View style={[{ width: 50, height: 50 }, a]} />`), late: true },
  'A loop that never ends, with the guard': { src: wrap(`let i = 0; while (true) i++; ${box}`) },
  'A loop that never ends in an animation, with the guard': { src: wrap(`const v = useSharedValue(1); const a = useAnimatedStyle(() => { let i = 0; while (v.value) i++; return { opacity: i } }); return <Animated.View style={[{ width: 50, height: 50 }, a]} />`), late: true },
  'A loop that never ends, without the guard': { src: wrap(`let i = 0; while (true) i++; ${box}`), guarded: false },
  'A loop that never ends in an animation, without the guard': { src: wrap(`const v = useSharedValue(1); const a = useAnimatedStyle(() => { let i = 0; while (v.value) i++; return { opacity: i } }); return <Animated.View style={[{ width: 50, height: 50 }, a]} />`), guarded: false, late: true },
}
const good = pack(V[5][1])
for (const [name, b] of Object.entries(bad)) {
  let code
  try { code = b.raw ?? pack(b.src, { guarded: b.guarded }) } catch (e) { note(`${name}: stopped before it was sent, ${e.message.slice(0, 80)}`); continue }
  const later = b.late && next((m) => m.type === 'failed', 3500)
  const r = await give(name, code)
  const l = later && (await later)
  const how = r.end?.type === 'failed' ? `caught while ${r.end.how}: ${r.end.error}` : l ? `caught ${l.how}: ${l.error}` : r.end ? 'drew something, with no error' : 'no answer'
  await phone.shot(`bad-${name.replace(/\W+/g, '-').toLowerCase()}`)
  if (await alive()) {
    const again = await give('A good draft again', good)
    note(`${name}: ${how}. Everything kept running, and the next good draft ${again.seen ? `showed after ${again.seen}` : `did not show: ${JSON.stringify(again.end)}`}`)
    if (again.seen) { await wait(900); continue }
  } else note(`${name}: ${how}. Everything stopped answering.`)
  await phone.stop(); await wait(1000)
  const o = await open(); const back = o && (await next((m) => m.id === 'last good' && m.type === 'seen'))
  note(`   Opened again: ${o ? `it knew it had stopped during ${o.stoppedDuring ?? 'nothing'}, and the last good version ${back ? 'came back' : 'did not come back'}` : 'it did not open'}`)
  await phone.shot(`after-${name.replace(/\W+/g, '-').toLowerCase()}`)
}
await phone.done(); note('\nEnd.'); process.exit(0)
