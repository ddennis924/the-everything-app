// Goes the same way as the iPhone: to the server from outside, with its key and pass, and has the real Claude make a tiny app.
// Then it throws that app away. builder/setup.sh runs it. It prints no keys.
//   PROVE=<the code> node builder/prove.mjs
// With MORE=1 it also sends a photo and has Claude ask something, and answers that.
// With ONLY=door it just tries to get in: 0 is in, 3 is stopped at the front door, 4 is stopped by the builder, 1 is something else.
import { lookup as here, Resolver } from 'node:dns/promises'
import { createRequire } from 'node:module'
import { networkInterfaces } from 'node:os'
import { deflateSync, crc32 } from 'node:zlib'
const { WebSocket } = createRequire(import.meta.url)('ws')

const { u, k, p } = JSON.parse(Buffer.from(process.env.PROVE.trim().slice(5), 'base64url').toString())
const began = Date.now(), say = (t) => console.log(`${`${((Date.now() - began) / 1000).toFixed(0)} s`.padStart(6)}  ${t}`)
const { hostname, port } = new URL(u)

// On the server itself, its own name can lead straight back to it, past the front door. The iPhone asks the internet, so this does too.
const own = new Set(Object.values(networkInterfaces()).flat().map((i) => i.address)), isOwn = (a) => own.has(a) || /^127\.|^::1$/.test(a)
async function outside() {
  for (const server of [null, '1.1.1.1', '8.8.8.8']) {
    const r = new Resolver({ timeout: 4000, tries: 1 })
    if (server) r.setServers([server])
    const found = (await r.resolve4(hostname).catch(() => [])).filter((a) => !isOwn(a))
    if (found.length) return found[0]
  }
  return null
}

/** Connects and says hello. Gives the open line, or the reason why not. */
const knock = (url, more) => new Promise((good, bad) => {
  const ws = new WebSocket(url, { handshakeTimeout: 20_000, ...more })
  ws.on('unexpected-response', (_, r) => bad(Object.assign(new Error(`the front door said no (${r.statusCode})`), { stopped: r.statusCode < 500 && r.statusCode !== 429 ? 3 : 1 })))
  ws.on('error', bad)
  ws.on('close', (code) => bad(Object.assign(new Error(code === 4001 ? 'the builder does not know this key' : `it closed (${code})`), { stopped: code === 4001 ? 4 : 1 })))
  ws.on('open', () => ws.send(JSON.stringify({ type: 'hello', key: k })))
  ws.once('message', () => good(ws))
})

/** A picture that is all orange, to see whether Claude can look at it. */
function orange() {
  const part = (name, data) => { const body = Buffer.concat([Buffer.from(name), data]), size = Buffer.alloc(4), sum = Buffer.alloc(4); size.writeUInt32BE(data.length); sum.writeUInt32BE(crc32(body)); return Buffer.concat([size, body, sum]) }
  const head = Buffer.from([0, 0, 0, 64, 0, 0, 0, 64, 8, 2, 0, 0, 0]), line = Buffer.concat([Buffer.from([0]), Buffer.alloc(192, Buffer.from([255, 128, 0]))])
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', deflateSync(Buffer.concat(Array(64).fill(line)))), part('IEND', Buffer.alloc(0))]).toString('base64')
}
/** What comes after the first change. `ok` looks at what Claude answered since then. */
const MORE = process.env.MORE ? [
  { what: 'A photo', say: { text: 'Give the circle the color of this photo, and name that color in your answer.', photos: [orange()] }, ok: (said, changed) => changed && /orange/i.test(said.map((e) => e.text).join(' ')) },
  { what: 'A question', say: { text: 'Ask me which of two shapes I want instead of the circle, with those two to tap. Change nothing yet.' }, ok: (said) => said.at(-1)?.options?.length > 1 },
  { what: 'The answer', say: (said) => ({ text: said.at(-1).options[0] }), ok: (_, changed) => changed },
] : []

/** Has Claude make something small. */
const make = (ws) => new Promise((good, bad) => {
  let folder = '', drafts = 0, over = false, at = -1, said = [], changed = false
  const send = (m) => ws.send(JSON.stringify(m)), stop = (f) => (v) => { if (over) return; over = true; if (folder) send({ type: 'remove', folder }); setTimeout(() => f(v), 1500) }
  const no = (why) => stop(bad)(new Error(why))
  const next = () => {
    const step = MORE[++at]
    if (!step) return stop(good)()
    const words = typeof step.say === 'function' ? step.say(said) : step.say
    said = []; changed = false
    say(`${step.what}: "${words.text}"`)
    send({ type: 'say', folder, ...words })
  }
  setTimeout(() => no(`it took longer than ${MORE.length ? 15 : 5} minutes`), MORE.length ? 900_000 : 300_000).unref()
  ws.on('close', () => bad(new Error('the connection closed')))
  ws.on('message', (d) => {
    if (over) return
    const m = JSON.parse(String(d))
    if (m.type === 'app') { folder = m.folder; say('A new app opened.') }
    if (m.type === 'busy' && m.busy) say(m.busy)
    if (m.type === 'busy' && !m.busy && folder) {
      if (at < 0 && !changed) return no('Claude stopped without changing the app')
      if (at >= 0 && !MORE[at].ok(said, changed)) return no(`${MORE[at].what} did not do what it should`)
      if (at >= 0) say(`${MORE[at].what} works.`)
      return next()
    }
    if (m.type === 'draft') say(`The app changed on the screen (${++drafts}).`)
    if (m.type === 'chat' && m.entry.who === 'claude') { said.push(m.entry); say(`Claude: ${m.entry.text}${m.entry.options ? ` [${m.entry.options.join(' | ')}]` : ''}`) }
    if (m.type === 'chat' && m.entry.who === 'note') no(m.entry.text)
    if (m.type === 'sorry') no(m.message)
    if (m.type === 'versions' && m.versions.length > 1) { changed = true; say('Saved as a version.') }
  })
  send({ type: 'new', name: 'Proof run', wish: 'Just show one big green circle as a tap counter. Keep it as small as you can.' })
})

const local = await here(hostname).then((a) => a.address, () => ''), address = await outside()
say(`On this server, its name leads to ${!local ? 'nothing' : isOwn(local) ? 'the server itself, past the front door' : 'the front door'}. From outside, it leads to ${address ? 'the front door' : 'nothing I could find'}.`)
let door = '', claude = '', ws = null
try {
  ws = await knock(u, { headers: p ? { 'X-Exedev-Authorization': `Bearer ${p}` } : {}, ...(address && { lookup: (_, o, done) => (o.all ? done(null, [{ address, family: 4 }]) : done(null, address, 4)) }) })
  say('Through the front door, and the builder knows the key.')
  if (process.env.ONLY === 'door') process.exit(0)
} catch (e) {
  door = e.message.split(':').filter((x) => !/^error$|^\.\.|^\d*\s*$/.test(x)).join(':').trim()
  say(`The front door didn't work: ${door}`)
  if (process.env.ONLY === 'door') process.exit(e.stopped ?? 1)
  say('Trying Claude from inside the server instead.')
  ws = await knock(`ws://127.0.0.1:${port}`).catch((e) => { claude = `the builder itself doesn't answer: ${e.message}`; return null })
}
if (ws) await make(ws).catch((e) => (claude = e.message))
console.log(`\nFront door: ${door ? `NOT YET (${door})` : 'works'}\nClaude:     ${claude ? `NOT YET (${claude})` : 'works'}\n${door || claude ? '\nNOT YET. Send these lines to Claude.' : '\nIT WORKS'}`)
process.exit(door || claude ? 1 : 0)
