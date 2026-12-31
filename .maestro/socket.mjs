// Just enough of a web socket to need no packages, because the Macs that run the test have none.
import { createHash } from 'node:crypto'

/** Answers a phone that calls, hands on what it says, and gives back a way to answer. */
export function wire(req, socket, hears) {
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash('sha1').update(`${req.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64')}\r\n\r\n`)
  const send = (m) => {
    const body = Buffer.from(JSON.stringify(m)), head = body.length < 126 ? Buffer.from([0x81, body.length]) : body.length < 65536 ? Buffer.from([0x81, 126, body.length >> 8, body.length & 255]) : Buffer.concat([Buffer.from([0x81, 127]), (() => { const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(body.length)); return b })()])
    if (socket.writable) socket.write(Buffer.concat([head, body]))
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
      if (op === 1) { const m = JSON.parse(body.toString()); hears(m) }
    }
  })
  return send
}
