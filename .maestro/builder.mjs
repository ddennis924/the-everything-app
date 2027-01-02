// Stands in for the builder's server in the iPhone test. The drafts are real ones, from tools/record-drafts.mjs. What it says is not.
// It speaks just enough of a web socket to need no packages, because the Macs that run the test have none.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'

const drafts = JSON.parse(readFileSync(new URL('./drafts.json', import.meta.url), 'utf8'))
const drawn = JSON.parse(readFileSync(new URL('./pages.json', import.meta.url), 'utf8'))
// Bucketwise as it is now, with all its pages. The workflow makes it for each run, so it isn't in the repository.
const many = new URL('./many.json', import.meta.url), pages = existsSync(many) ? JSON.parse(readFileSync(many, 'utf8')) : {}
const draft = (name) => ({ id: name, ...(drafts[name] ?? pages[name]) })
const KEY = 'only-for-the-iphone-test-only-for-the-iphone-test', MANY = 'many-pages-for-the-iphone-test-many-pages'

export function builder(req, socket) {
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash('sha1').update(`${req.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64')}\r\n\r\n`)
  const send = (m) => {
    const body = Buffer.from(JSON.stringify(m)), head = body.length < 126 ? Buffer.from([0x81, body.length]) : body.length < 65536 ? Buffer.from([0x81, 126, body.length >> 8, body.length & 255]) : Buffer.concat([Buffer.from([0x81, 127]), (() => { const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(body.length)); return b })()])
    if (socket.writable) socket.write(Buffer.concat([head, body]))
  }
  // Which app this is about, by the key the phone came with.
  let state = plants, folder = 'plants', card = { folder, name: 'Plants', symbol: 'leaf.fill', color: '#2f8f5b', draft: true }, can = ['photos', 'plan', 'model', 'mid', 'pages']
  const later = (ms, m) => setTimeout(() => send(m), ms)
  const does = {
    hello: (m) => {
      if (m.key === MANY && m.can?.includes('trial')) { state = Object.assign(bucketwise, asIs()); folder = 'bucketwise'; card = { folder, name: 'Bucketwise', symbol: 'basket.fill', color: '#5546c8', draft: true }; can = [...can, 'trial'] }
      return m.key === KEY || state === bucketwise ? send({ type: 'apps', can, apps: Object.keys(state.shown).length ? [card] : [] }) : socket.end(Buffer.from([0x88, 2, 0x0f, 0xa1]))
    },
    open: () => send({ type: 'app', ...state.app(), draft: draft(state.now) }),
    new: ({ wish }) => {
      Object.assign(state, { shown: { plants: true }, now: 'new', chat: [], versions: [], photos: {}, pages: [] })
      send({ type: 'app', ...state.app(), draft: draft('new') })
      send({ type: 'apps', can, apps: [card] })
      does.say({ text: wish })
    },
    say: ({ text, photos = [], plan, mid, page }) => {
      const mine = state.say('you', text || 'Have a look at this.', send, { ...(photos.length && { photos: photos.length }), ...(plan && { plan }), ...(mid && { mid }), ...(page !== undefined && { page, about: state.pages.find((p) => p.id === page)?.title }) })
      photos.forEach((p, i) => (state.photos[`${mine.id} ${i}`] = p))
      if (photos.length) return state.say('claude', `I see ${photos.length} photo.`, send)
      if (/^ask me/i.test(text)) return state.say('claude', 'Which color?', send, { options: ['Green', 'Blue'] })
      if (/^draw/i.test(text)) {
        send({ type: 'busy', folder, busy: 'Drawing a page' })
        drawn.forEach((_, i) => setTimeout(() => { state.pages = drawn.slice(0, i + 1).map((p) => ({ ...p, set: mine.id, what: text, at: mine.at })); send({ type: 'pages', folder, pages: state.pages }) }, 1000 * (i + 1)))
        return setTimeout(() => {
          const said = state.say('claude', 'Two ways to begin.\n\nWhich one?', send, { options: drawn.map((p) => p.title) })
          said.shows = drawn.map((p) => p.id)
          send({ type: 'showed', folder, id: said.id, shows: said.shows })
          send({ type: 'busy', folder, busy: '' })
        }, 1000 * (drawn.length + 1))
      }
      if (text === 'Green') return state.say('claude', 'Green it is.', send)
      const next = /change the month/i.test(text) ? 'month' : /counter/i.test(text) ? 'counter' : /break/i.test(text) ? 'broken' : /my things/i.test(text) ? 'personal' : /home screen/i.test(text) ? 'widget' : /friends/i.test(text) ? 'friends' : 'words'
      send({ type: 'busy', folder, busy: text === 'Add a counter.' ? 'Thinking' : 'Changing the screen' })
      // What was said out loud goes slower, so the pictures show each moment of it.
      const slow = text === 'Add a counter.' ? 4 : 1
      const steps = ['Looking at the code', 'Changing how it works', 'Changing the screen']
      steps.forEach((_, i) => later(200 * slow * (i + 1) + (slow > 1 ? 2500 : 0), { type: 'steps', folder, steps: steps.slice(0, i + 1) }))
      if (slow > 1) setTimeout(() => state.say('claude', 'You want something to count with. I put it in the middle.', send), 2500)
      later(slow > 1 ? 8000 : 1200, { type: 'part', folder, text: 'Done.' })
      setTimeout(() => {
        state.now = next
        send({ type: 'draft', folder, draft: draft(next) })
        if (next === 'broken') return
        state.versions.push({ id: next, what: text, at: Date.now() })
        send({ type: 'versions', folder, versions: state.versions, at: next })
        state.say('claude', 'Done. Have a look.', send, { steps, made: next, next: ['Make the words bigger', 'Add a picture'] })
        send({ type: 'full', folder, full: 0.12 })
        later(100, { type: 'busy', folder, busy: '' })
      }, slow > 1 ? 8300 : 1500)
    },
    unpage: ({ page }) => { state.pages = state.pages.filter((p) => p.id !== page); send({ type: 'pages', folder, pages: state.pages }) },
    failed: ({ id, message }) => {
      state.say('claude', `The iPhone said: ${message}`, send)
      if (id === 'broken') { state.now = 'counter'; later(1500, { type: 'draft', folder, draft: draft('counter') }) }
      later(1600, { type: 'busy', folder, busy: '' })
    },
    photo: ({ id, n }) => state.photos[`${id} ${n}`] && send({ type: 'photo', folder, id, n, data: state.photos[`${id} ${n}`] }),
    look: ({ id }) => send({ type: 'look', folder, id, draft: draft(id) }),
    back: ({ id }) => { state.now = id; send({ type: 'draft', folder, draft: draft(id) }); send({ type: 'versions', folder, versions: state.versions, at: id }) },
  }
  let had = Buffer.alloc(0)
  socket.on('error', () => {})
  socket.on('data', (d) => {
    had = Buffer.concat([had, d])
    while (had.length >= 6) {
      const op = had[0] & 15, short = had[1] & 127, at = short === 127 ? 10 : short === 126 ? 4 : 2
      if (had.length < at + 4) return
      const size = short === 127 ? Number(had.readBigUInt64BE(2)) : short === 126 ? had.readUInt16BE(2) : short
      if (had.length < at + 4 + size) return
      const mask = had.subarray(at, at + 4), body = Buffer.from(had.subarray(at + 4, at + 4 + size)).map((b, i) => b ^ mask[i % 4])
      had = had.subarray(at + 4 + size)
      if (op === 8) return socket.end()
      if (op === 1) { const m = JSON.parse(body.toString()); does[m.type]?.(m) }
    }
  })
}
const begin = (folder, name, more) => ({
  shown: {}, now: 'new', chat: [], versions: [], photos: {}, pages: [], ...more,
  app() { return { folder, name, chat: this.chat, versions: this.versions, pages: this.pages, at: this.versions.at(-1)?.id ?? null, busy: '' } },
  say(who, text, send, more) { const entry = { id: this.chat.length + 1, who, text, at: Date.now(), ...more }; this.chat.push(entry); send({ type: 'chat', folder, entry }); return entry },
})
const plants = begin('plants', 'Plants')
const asIs = () => ({ shown: { bucketwise: true }, now: 'whole', chat: [], versions: [{ id: 'whole', what: 'The finished app', at: Date.now() }] })
const bucketwise = begin('bucketwise', 'Bucketwise', asIs())
