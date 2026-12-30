// Stands in for the builder's server in the iPhone test. The drafts are real ones, from tools/record-drafts.mjs. What it says is not.
// It speaks just enough of a web socket to need no packages, because the Macs that run the test have none.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const drafts = JSON.parse(readFileSync(new URL('./drafts.json', import.meta.url), 'utf8'))
const draft = (name) => ({ id: name, ...drafts[name] })
const KEY = 'only-for-the-iphone-test-only-for-the-iphone-test'

export function builder(req, socket) {
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash('sha1').update(`${req.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64')}\r\n\r\n`)
  const send = (m) => {
    const body = Buffer.from(JSON.stringify(m)), head = body.length < 126 ? Buffer.from([0x81, body.length]) : body.length < 65536 ? Buffer.from([0x81, 126, body.length >> 8, body.length & 255]) : Buffer.concat([Buffer.from([0x81, 127]), (() => { const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(body.length)); return b })()])
    if (socket.writable) socket.write(Buffer.concat([head, body]))
  }
  const folder = 'plants', card = { folder, name: 'Plants', symbol: 'leaf.fill', color: '#2f8f5b', draft: true }
  const later = (ms, m) => setTimeout(() => send(m), ms)
  const does = {
    hello: (m) => (m.key === KEY ? send({ type: 'apps', apps: Object.keys(state.shown).length ? [card] : [] }) : socket.end(Buffer.from([0x88, 2, 0x0f, 0xa1]))),
    open: () => send({ type: 'app', ...state.app(), draft: draft(state.now) }),
    new: ({ wish }) => {
      state.shown.plants = true
      state.now = 'new'
      send({ type: 'app', ...state.app(), draft: draft('new') })
      send({ type: 'apps', apps: [card] })
      does.say({ text: wish })
    },
    say: ({ text }) => {
      state.say('you', text, send)
      if (/^ask me/i.test(text)) return state.say('claude', 'Which color?', send, { options: ['Green', 'Blue'] })
      if (text === 'Green') return state.say('claude', 'Green it is.', send)
      const next = /counter/i.test(text) ? 'counter' : /break/i.test(text) ? 'broken' : 'words'
      send({ type: 'busy', folder, busy: 'Changing the screen' })
      setTimeout(() => {
        state.now = next
        send({ type: 'draft', folder, draft: draft(next) })
        if (next === 'broken') return
        state.versions.push({ id: next, what: text, at: Date.now() })
        send({ type: 'versions', folder, versions: state.versions, at: next })
        state.say('claude', 'Done. Have a look.', send)
        later(100, { type: 'busy', folder, busy: '' })
      }, 1500)
    },
    failed: ({ id, message }) => {
      state.say('claude', `The iPhone said: ${message}`, send)
      if (id === 'broken') { state.now = 'counter'; later(1500, { type: 'draft', folder, draft: draft('counter') }) }
      later(1600, { type: 'busy', folder, busy: '' })
    },
    look: ({ id }) => send({ type: 'look', folder, id, draft: draft(id) }),
    back: ({ id }) => { state.now = id; send({ type: 'draft', folder, draft: draft(id) }); send({ type: 'versions', folder, versions: state.versions, at: id }) },
  }
  let had = Buffer.alloc(0)
  socket.on('error', () => {})
  socket.on('data', (d) => {
    had = Buffer.concat([had, d])
    while (had.length >= 6) {
      const op = had[0] & 15, short = had[1] & 127, at = short === 126 ? 4 : 2, size = short === 126 ? had.readUInt16BE(2) : short
      if (had.length < at + 4 + size) return
      const mask = had.subarray(at, at + 4), body = Buffer.from(had.subarray(at + 4, at + 4 + size)).map((b, i) => b ^ mask[i % 4])
      had = had.subarray(at + 4 + size)
      if (op === 8) return socket.end()
      if (op === 1) { const m = JSON.parse(body.toString()); does[m.type]?.(m) }
    }
  })
}
const state = {
  shown: {}, now: 'new', chat: [], versions: [],
  app() { return { folder: 'plants', name: 'Plants', chat: this.chat, versions: this.versions, at: this.versions.at(-1)?.id ?? null, busy: '' } },
  say(who, text, send, more) { const entry = { id: this.chat.length + 1, who, text, at: Date.now(), ...more }; this.chat.push(entry); send({ type: 'chat', folder: 'plants', entry }) },
}
