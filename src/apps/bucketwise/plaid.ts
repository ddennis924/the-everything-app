import type { Plaid } from 'plaid'
import { today } from '../../kit/date'
import { categorize } from './core/spending'
import type { Account, Item, Transaction } from './core/types'
import { getRates, rateOn, RATES, toUS } from './rates'

/** Your own Plaid keys. They live in the Keychain and go only to Plaid. */
export interface Keys {
  clientId: string
  secret: string
  env: 'sandbox' | 'production'
}
export interface NewItem { id: string; token: string; institution: string }
export interface SyncResult {
  accounts: Omit<Account, 'itemId'>[]
  changed: (Omit<Transaction, 'ownCategory'> & { replaces: string | null })[]
  removed: string[]
  cursor: string | null
  /** False while Plaid is still gathering history. */
  ready: boolean
}

export class PlaidError extends Error {
  constructor(public code: string, message: string) {
    super(message)
  }
}

export function plaid(keys: Keys, base = `https://${keys.env}.plaid.com`, rates = RATES) {
  async function call<T>(path: string, body: object): Promise<T> {
    const stop = new AbortController()
    const timer = setTimeout(() => stop.abort(), 60_000)
    let ok: boolean
    let data: (T & { error_code?: string; error_message?: string }) | null
    try {
      const res = await fetch(base + path, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'plaid-client-id': keys.clientId, 'plaid-secret': keys.secret, 'plaid-version': '2020-09-14' },
        body: JSON.stringify(body),
        signal: stop.signal,
      })
      ok = res.ok
      data = await res.json()
    } catch {
      throw new PlaidError('OFFLINE', 'Could not reach Plaid. Check your connection and try again.')
    } finally {
      clearTimeout(timer)
    }
    if (data?.error_code) throw new PlaidError(data.error_code, data.error_message ?? data.error_code)
    if (!ok || !data) throw new PlaidError('OFFLINE', 'Plaid had a problem. Try again in a minute.')
    return data
  }

  async function linkToken(extra: object): Promise<Plaid.LinkTokenCreateResponse & { noCanada?: boolean }> {
    const start = (countries: string[]) =>
      call<Plaid.LinkTokenCreateResponse>('/link/token/create', { client_name: 'Bucketwise', language: 'en', country_codes: countries, user: { client_user_id: 'owner' }, ...extra })
    try {
      return await start(['US', 'CA'])
    } catch (e) {
      // A Plaid account without Canada turns the whole request down. American banks should still work.
      if (!(e instanceof PlaidError) || !['INVALID_PRODUCT', 'INVALID_FIELD', 'PRODUCTS_NOT_SUPPORTED', 'UNAUTHORIZED_ROUTE_ACCESS'].includes(e.code)) throw e
      return { ...(await start(['US'])), noCanada: true }
    }
  }

  /** Throws if Plaid does not accept the keys. */
  const check = async () => void (await linkToken({ products: ['transactions'] }))

  /** Starts a sign-in on Plaid's own page. With `token`, it signs in to an existing connection again. */
  async function startLink(kind: Item['kind'], token?: string) {
    const data = await linkToken({
      hosted_link: {},
      ...(token
        ? { access_token: token }
        : kind === 'bank'
          ? { products: ['transactions'], transactions: { days_requested: 365 } }
          : { products: ['investments'] }),
    })
    const url = data.hosted_link_url ?? ''
    if (!/^https:\/\/([a-z0-9-]+\.)*plaid\.com\//.test(url)) throw new PlaidError('NO_HOSTED_LINK', 'Plaid did not return a sign-in page.')
    return { linkToken: data.link_token, url, ...(data.noCanada && !token && { noCanada: true }) }
  }

  async function linkResult(token: string): Promise<{ finished: boolean; exited: boolean; items: NewItem[] }> {
    const { link_sessions: sessions = [] } = await call<Plaid.LinkTokenGetResponse>('/link/token/get', { link_token: token })
    const items: NewItem[] = []
    for (const a of sessions.flatMap((s) => s.results?.item_add_results ?? [])) {
      const { item_id, access_token } = await call<Plaid.ItemPublicTokenExchangeResponse>('/item/public_token/exchange', { public_token: a.public_token })
      items.push({ id: item_id, token: access_token, institution: a.institution?.name ?? 'Bank' })
    }
    const finished = sessions.some((s) => s.finished_at)
    return { finished, exited: finished && sessions.every((s) => !s.finished_at || Boolean(s.exit ?? s.on_exit)), items }
  }

  async function transactions(token: string, start: string | null): Promise<Omit<SyncResult, 'accounts'>> {
    for (let attempt = 1; ; attempt++) {
      const all: Omit<SyncResult, 'accounts'> = { changed: [], removed: [], cursor: start, ready: true }
      try {
        for (let more = true; more; ) {
          const page = await call<Plaid.TransactionsSyncResponse>('/transactions/sync', { access_token: token, cursor: all.cursor ?? undefined, count: 500, options: { include_original_description: true } })
          for (const t of [...page.added, ...page.modified]) {
            const primary = t.personal_finance_category?.primary
            // For pay and transfers, the bank's own text says more than Plaid's guess at a shop.
            const plain = /^(TRANSFER|OTHER|INCOME|LOAN)/.test(primary ?? 'OTHER')
            const name = (plain ? t.name || t.merchant_name : t.merchant_name || t.name) || 'Unknown', text = t.original_description || t.name
            const where = [t.location?.city, t.location?.region].filter(Boolean).join(', ') || (t.payment_channel === 'online' ? 'Online' : '')
            all.changed.push({
              id: t.transaction_id, accountId: t.account_id, date: t.authorized_date ?? t.date, amount: t.amount, ...(t.iso_currency_code === 'CAD' && { canadian: t.amount }), pending: t.pending, replaces: t.pending_transaction_id ?? null,
              name, ...(text && text !== name && { text }), ...(where && { where }),
              category: categorize(primary, t.personal_finance_category?.detailed),
            })
          }
          all.removed.push(...page.removed.map((t) => t.transaction_id))
          all.cursor = page.next_cursor || null
          // Older history may still be on its way.
          all.ready = !['NOT_READY', 'INITIAL_UPDATE_COMPLETE'].includes(page.transactions_update_status)
          more = page.has_more
        }
        return all
      } catch (e) {
        // The data changed while we were paging. Plaid says to start again from the first cursor.
        if ((e as PlaidError).code !== 'TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION' || attempt === 4) throw e
      }
    }
  }

  async function sync(token: string, kind: Item['kind'], cursor: string | null): Promise<SyncResult> {
    const { accounts } = await call<Plaid.AccountsGetResponse>('/accounts/get', { access_token: token })
    const news = kind === 'bank' ? await transactions(token, cursor) : { changed: [], removed: [], cursor: null, ready: true }
    const odd = accounts.map((a) => a.balances.iso_currency_code).find((c) => c && !['USD', 'CAD'].includes(c))
    if (odd) throw new PlaidError('CURRENCY', `One of these accounts is in ${odd}. Bucketwise can only count US and Canadian dollars.`)
    // An empty account can come without a currency. Then it has the one of the others at that bank.
    const usual = accounts.map((a) => a.balances.iso_currency_code).find(Boolean)
    return inUS({
      accounts: accounts.map((a) => {
        const balance = a.balances.current ?? a.balances.available ?? 0
        return { id: a.account_id, name: a.name, mask: a.mask, type: a.type, subtype: a.subtype, balance, ...((a.balances.iso_currency_code ?? usual) === 'CAD' && { canadian: balance }) }
      }),
      ...news,
    })
  }

  /** Canadian dollars counted as US dollars. When there is no rate, nothing is saved, so a wrong amount never gets in. */
  async function inUS(r: SyncResult): Promise<SyncResult> {
    const days = r.changed.filter((t) => t.canadian !== undefined).map((t) => t.date), now = today()
    if (!days.length && r.accounts.every((a) => a.canadian === undefined)) return r
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 30_000)
    try {
      const list = await getRates([now, ...days].sort()[0], stop.signal, rates)
      return {
        ...r,
        accounts: r.accounts.map((a) => (a.canadian === undefined ? a : { ...a, balance: toUS(a.canadian, rateOn(list, now)) })),
        changed: r.changed.map((t) => (t.canadian === undefined ? t : { ...t, amount: toUS(t.canadian, rateOn(list, t.date)) })),
      }
    } catch {
      throw new PlaidError('RATES', "Couldn't get the exchange rate for Canadian dollars. Pull down to try again.")
    } finally {
      clearTimeout(timer)
    }
  }

  async function remove(token: string) {
    try {
      await call('/item/remove', { access_token: token })
    } catch (e) {
      // Already gone at Plaid's end.
      if (!(e instanceof PlaidError && ['ITEM_NOT_FOUND', 'INVALID_ACCESS_TOKEN'].includes(e.code))) throw e
    }
  }

  return { check, startLink, linkResult, sync, remove }
}
