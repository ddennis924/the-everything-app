// Stands in for Claude while the app is tested on GitHub, so that needs no key and costs nothing. It knows three questions.
import { createServer } from 'node:http'
import { builder } from './builder.mjs'
import { caller } from './caller.mjs'

const text = (t) => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: t }] })
const use = (name, input) => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't1', name: `Bucketwise-${name}`, input }] })
let fails = 1

createServer(async (req, res) => {
  let body = ''
  for await (const part of req) body += part
  const answer = (status, data) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(data))
  if (req.method === 'OPTIONS') return res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }).end()
  // The voice service. A key for it has a name of its own.
  if (req.url.startsWith('/v1/voices') || req.url.startsWith('/v1/convai/')) return req.headers['xi-api-key'] !== 'test-voice' ? answer(401, {}) : answer(200, { voices: [], agent_id: 'test', signed_url: 'ws://localhost:4600/call' })
  if (req.method === 'GET') return answer(req.headers['x-api-key'] === 'test-key' ? 200 : 401, {})
  const { messages } = JSON.parse(body), last = messages.at(-1).content
  await new Promise((r) => setTimeout(r, 1200))
  if (last[0].type === 'tool_result') {
    const found = JSON.parse(last[0].content)
    return answer(200, text(found.found ? `You spent $${Math.round(found.total).toLocaleString('en-US')} on food, over ${found.found}.` : 'That leaves more a month for your goals.'))
  }
  const asked = last.at(-1).text
  if (/lower/i.test(asked)) return answer(200, use('set_group_amount', { group: 'Food', amount: Number(asked.match(/\$(\d+)/)[1]) }))
  if (/spend on food/i.test(asked)) return answer(200, use('find_payments', { group: 'Food' }))
  // Fails once, to test trying again.
  if (/busy/i.test(asked) && fails-- > 0) return answer(529, {})
  return answer(200, text('Hello from the test.'))
}).on('upgrade', (req, socket) => (req.url === '/call' ? caller : builder)(req, socket)).listen(4600)
