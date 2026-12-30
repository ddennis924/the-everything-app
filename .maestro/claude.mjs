// Stands in for Claude while the app is tested on GitHub, so that needs no key and costs nothing. It knows three questions, and has made-up news.
import { createServer } from 'node:http'
import { builder } from './builder.mjs'

const text = (t) => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: t }] })
const use = (name, input) => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't1', name: `Bucketwise-${name}`, input }] })
let fails = 1

// Made-up feeds for Newsfeed, so its pictures are the same every time.
const PAPER = [
  ['The ferry that runs on rainwater', 'A small harbor town has been crossing the bay without fuel for a year. Its neighbors now want one too.'],
  ['Night trains are back, and booked until spring', 'Three new lines opened this month. The beds sold out first.'],
  ['A library lends out telescopes', 'Forty people are on the waiting list, and the sky has been clear all week.'],
  ['Why bakers are watching the wind', 'A dry autumn changed the flour. The bread is catching up.'],
  ['The bridge that hums in the cold', 'Engineers found the note. It is close to an A.'],
  ['Chess clubs fill up again', 'Most new members are over sixty or under twelve.'],
]
const FILMS = ['How deep is a puddle, really?', 'We built a clock that runs on sand', 'The map with one mistake']
const feed = (of) => {
  const film = of.includes('youtube'), shift = [...of].reduce((n, c) => n + c.charCodeAt(0), 0) % 5
  const items = (film ? FILMS : PAPER).map((_, i, all) => {
    const x = all[(i + shift) % all.length]
    const at = new Date(Date.now() - (i * (film ? 26 : 7) + shift) * 3600_000 - 900_000).toISOString()
    return film
      ? `<entry><yt:videoId>v${shift}${i}</yt:videoId><title>${x}</title><link rel="alternate" href="https://www.youtube.com/watch?v=v${shift}${i}"/><published>${at}</published></entry>`
      : `<entry><title>${x[0]}</title><link rel="alternate" href="https://example.com/${encodeURIComponent(of)}/${i}"/><summary>${x[1]}</summary><published>${at}</published></entry>`
  })
  return `<feed><title>A made-up source</title>${items.join('')}</feed>`
}

createServer(async (req, res) => {
  let body = ''
  for await (const part of req) body += part
  const answer = (status, data) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(data))
  if (req.url.startsWith('/feed?of=')) {
    const of = decodeURIComponent(req.url.slice(9))
    return res.writeHead(200, { 'content-type': 'application/xml', 'access-control-allow-origin': '*' }).end(feed(of))
  }
  if (req.method === 'OPTIONS') return res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }).end()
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
}).on('upgrade', builder).listen(4600)
