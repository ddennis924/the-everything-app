import { createServer, type Server } from 'node:http'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { plaid } from '../plaid'

// A stand-in for Plaid's API.
let fake: Server
let p: ReturnType<typeof plaid>
const seen: { path: string; body: any; headers: any }[] = []
let script: 'collecting' | 'conflict' | 'login' | 'keys' | 'broken' | 'canada' | 'odd' = 'collecting'
let conflictsLeft = 0
let session: object | null = null
let onlyUS = false, noRates = false

const txn = (id: string, amount: number, primary: string, detailed: string, extra = {}) => ({
  transaction_id: id, account_id: 'acc-1', date: '2026-11-10', amount, name: id, merchant_name: null, pending: false, pending_transaction_id: null,
  personal_finance_category: { primary, detailed }, ...extra,
})
const page = (x: object) => ({ added: [], modified: [], removed: [], has_more: false, next_cursor: 'c', transactions_update_status: 'HISTORICAL_UPDATE_COMPLETE', ...x })
const fault = (error_code: string): [number, object] => [400, { error_code, error_message: error_code.toLowerCase() }]

function reply(path: string, body: any): [number, object | string] {
  if (script === 'broken') return [502, '<html>']
  if (script === 'keys') return fault('INVALID_API_KEYS')
  if (path.startsWith('/rates')) return noRates ? [500, '<html>'] : [200, { observations: [{ d: '2026-11-05', FXCADUSD: { v: '0.7000' } }, { d: '2026-11-06', FXCADUSD: { v: '0.7200' } }, { d: '2026-11-09', FXCADUSD: { v: '0.7500' } }] }]
  if (path === '/link/token/create' && onlyUS && body.country_codes.length > 1) return fault('INVALID_FIELD')
  if (path === '/link/token/create') return [200, { link_token: 'link-1', hosted_link_url: body.hosted_link && 'https://secure.plaid.com/hl/1' }]
  if (path === '/link/token/get') return [200, { link_token: 'link-1', link_sessions: session ? [session] : [] }]
  if (path === '/item/public_token/exchange') return [200, { access_token: `access-${body.public_token}`, item_id: `item-${body.public_token}` }]
  if (path === '/item/remove') return fault('ITEM_NOT_FOUND')
  if (script === 'login') return fault('ITEM_LOGIN_REQUIRED')
  if (script === 'canada' || script === 'odd') {
    if (path === '/transactions/sync') return [200, page({ added: [txn('weekend', 50, 'FOOD_AND_DRINK', 'FOOD_AND_DRINK_COFFEE', { date: '2026-11-08', iso_currency_code: 'CAD' }), txn('home', 50, 'FOOD_AND_DRINK', 'FOOD_AND_DRINK_COFFEE', { iso_currency_code: 'USD' })] })]
    return [200, { accounts: [{ account_id: 'acc-1', name: 'Chequing', mask: '1', type: 'depository', subtype: 'checking', balances: { current: 1000, available: null, iso_currency_code: script === 'odd' ? 'EUR' : 'CAD' } }, { account_id: 'acc-2', name: 'TFSA', mask: '2', type: 'investment', subtype: 'tfsa', balances: { current: 100, available: null, iso_currency_code: null } }] }]
  }
  if (path === '/accounts/get') return [200, { accounts: [{ account_id: 'acc-1', name: 'Checking', mask: '0000', type: 'depository', subtype: 'checking', balances: { current: 1500.5, available: 1400 } }] }]
  if (script === 'collecting') return [200, page({ next_cursor: '', transactions_update_status: 'NOT_READY' })]
  if (!body.cursor) return [200, page({ added: [txn('food', 40, 'FOOD_AND_DRINK', 'FOOD_AND_DRINK_GROCERIES')], has_more: true, next_cursor: 'p1' })]
  if (conflictsLeft-- > 0) return fault('TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION')
  return [200, page({ added: [txn('card', 900, 'LOAN_PAYMENTS', 'LOAN_PAYMENTS_CREDIT_CARD_PAYMENT', { pending_transaction_id: 'pend' })], removed: [{ transaction_id: 'pend' }], next_cursor: 'p2' })]
}

beforeAll(async () => {
  fake = createServer((req, res) => {
    let raw = ''
    req.on('data', (c) => (raw += c)).on('end', () => {
      const body = raw ? JSON.parse(raw) : {}
      seen.push({ path: req.url!, body, headers: req.headers })
      const [status, data] = reply(req.url!, body)
      res.writeHead(status).end(typeof data === 'string' ? data : JSON.stringify(data))
    })
  })
  await new Promise<void>((r) => fake.listen(0, '127.0.0.1', r))
  const base = `http://127.0.0.1:${(fake.address() as { port: number }).port}`
  p = plaid({ clientId: 'id-1', secret: 'secret-1', env: 'sandbox' }, base, `${base}/rates`)
})
afterAll(() => void fake.close())

it('starts a sign-in with the right keys and products', async () => {
  expect(await p.startLink('bank')).toEqual({ linkToken: 'link-1', url: 'https://secure.plaid.com/hl/1' })
  expect(seen.at(-1)!.headers).toMatchObject({ 'plaid-client-id': 'id-1', 'plaid-secret': 'secret-1' })
  expect(seen.at(-1)!.body).toMatchObject({ products: ['transactions'], hosted_link: {}, transactions: { days_requested: 365 } })
  await p.startLink('investment')
  expect(seen.at(-1)!.body.products).toEqual(['investments'])
  await p.startLink('bank', 'access-old')
  expect(seen.at(-1)!.body.access_token).toBe('access-old')
  expect(seen.at(-1)!.body.products).toBeUndefined()
})
it('collects the result of a sign-in', async () => {
  expect(await p.linkResult('link-1')).toEqual({ finished: false, exited: false, items: [] })
  session = { finished_at: '2026-12-28T00:00:00Z', exit: { error: null, metadata: null } }
  expect(await p.linkResult('link-1')).toEqual({ finished: true, exited: true, items: [] })
  session = { finished_at: '2026-12-28T00:00:00Z', results: { item_add_results: [{ public_token: 'pub', accounts: [], institution: { name: 'Test Bank' } }] } }
  expect((await p.linkResult('link-1')).items).toEqual([{ id: 'item-pub', token: 'access-pub', institution: 'Test Bank' }])
})
it('reports balances while Plaid is still collecting history', async () => {
  expect(await p.sync('t', 'bank', null)).toMatchObject({ ready: false, cursor: null, changed: [], accounts: [{ id: 'acc-1', balance: 1500.5 }] })
})
it('restarts from the first cursor when data changes mid-page', async () => {
  script = 'conflict'
  conflictsLeft = 1
  const r = await p.sync('t', 'bank', null)
  expect(r).toMatchObject({ ready: true, cursor: 'p2', removed: ['pend'] })
  expect(r.changed.map((t) => [t.id, t.category, t.replaces])).toEqual([['food', 'groceries', null], ['card', 'card', 'pend']])
})
it('offers Canadian banks, and only American ones when Plaid has Canada turned off', async () => {
  await p.startLink('bank')
  expect(seen.at(-1)!.body.country_codes).toEqual(['US', 'CA'])
  onlyUS = true
  expect(await p.startLink('bank')).toMatchObject({ linkToken: 'link-1', noCanada: true })
  expect(seen.at(-1)!.body.country_codes).toEqual(['US'])
  // Signing in to an American bank again has nothing to do with Canada.
  expect(await p.startLink('bank', 'access-old')).not.toHaveProperty('noCanada')
  onlyUS = false
})
it('counts Canadian dollars at the rate of the day, or the last one before a weekend', async () => {
  script = 'canada'
  const r = await p.sync('t', 'bank', null)
  expect(r.accounts[0]).toMatchObject({ balance: 750, canadian: 1000 })
  // Its bank didn't say, so it is taken to be like the other one there.
  expect(r.accounts[1]).toMatchObject({ balance: 75, canadian: 100 })
  expect(r.changed.map((t) => [t.id, t.amount, t.canadian])).toEqual([['weekend', 36, 50], ['home', 50, undefined]])
  const asked = seen.at(-1)!
  expect(asked.path).toBe('/rates?start_date=2026-10-29')
  expect(asked.headers['plaid-secret']).toBeUndefined()
})
it('saves nothing when an amount cannot be put in US dollars', async () => {
  noRates = true
  await expect(p.sync('t', 'bank', null)).rejects.toMatchObject({ code: 'RATES' })
  script = 'odd'
  await expect(p.sync('t', 'bank', null)).rejects.toMatchObject({ code: 'CURRENCY' })
  noRates = false
})
it('passes on faults, and treats an already removed bank as removed', async () => {
  script = 'login'
  await expect(p.sync('t', 'bank', null)).rejects.toMatchObject({ code: 'ITEM_LOGIN_REQUIRED' })
  await p.remove('t')
  script = 'keys'
  await expect(p.check()).rejects.toMatchObject({ code: 'INVALID_API_KEYS' })
  script = 'broken'
  await expect(p.check()).rejects.toMatchObject({ code: 'OFFLINE' })
})
