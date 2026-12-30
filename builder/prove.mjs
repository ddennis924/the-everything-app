// Goes the same way as the iPhone: to the server from outside, with its key and pass, and has the real Claude make a tiny app.
// Then it throws that app away. builder/setup.sh runs it. It prints no keys.
//   PROVE=<the code> node builder/prove.mjs
import { createRequire } from 'node:module'
const { WebSocket } = createRequire(import.meta.url)('ws')

const { u, k, p } = JSON.parse(Buffer.from(process.env.PROVE.trim().slice(5), 'base64url').toString())
const began = Date.now(), at = () => `${((Date.now() - began) / 1000).toFixed(0)} s`, say = (t) => console.log(`${at().padStart(6)}  ${t}`)
const ws = new WebSocket(u, { headers: p ? { 'X-Exedev-Authorization': `Bearer ${p}` } : {}, handshakeTimeout: 20_000 })
const send = (m) => ws.send(JSON.stringify(m))
let folder = '', drafts = 0, asked = 0, over = false
const end = (good, why) => {
  if (over) return
  over = true
  say(why)
  console.log(good ? '\nIT WORKS: this server, its front door and Claude.' : '\nNOT YET. Send these lines to Claude.')
  if (folder && ws.readyState === 1) { send({ type: 'remove', folder }); setTimeout(() => process.exit(good ? 0 : 1), 2000) } else process.exit(good ? 0 : 1)
}
setTimeout(() => end(false, 'It took longer than 5 minutes.'), 300_000)
ws.on('unexpected-response', (_, r) => end(false, `The front door said no (${r.statusCode}).`))
ws.on('error', (e) => end(false, `No connection: ${e.message}`))
ws.on('close', (code) => end(false, `The connection closed (${code}).`))
ws.on('open', () => { say('Through the front door.'); send({ type: 'hello', key: k }) })
ws.on('message', (d) => {
  const m = JSON.parse(String(d))
  if (m.type === 'apps' && !asked++) { say('The builder knows the key.'); send({ type: 'new', name: 'Proof run', wish: 'Just show one big green circle as a tap counter. Keep it as small as you can.' }) }
  if (m.type === 'app') { folder = m.folder; say('A new app opened.') }
  if (m.type === 'busy' && m.busy) say(m.busy)
  if (m.type === 'busy' && !m.busy && folder) end(false, 'Claude stopped without changing the app.')
  if (m.type === 'draft') say(`The app changed on the screen (${++drafts}).`)
  if (m.type === 'chat' && m.entry.who === 'claude') say(`Claude: ${m.entry.text}`)
  if (m.type === 'chat' && m.entry.who === 'note') end(false, m.entry.text)
  if (m.type === 'sorry') end(false, m.message)
  if (m.type === 'versions' && m.versions.length > 1) end(true, 'Saved as a version.')
})
