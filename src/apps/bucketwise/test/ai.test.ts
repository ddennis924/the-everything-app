import { afterEach, expect, it, vi } from 'vitest'
import { ask, ClaudeError } from '../../../ask/claude'
import { check, forClaude, linesOf, make, readSteps, tryOut, Unclear, undo, type Apps, type Step } from '../../../kit/actions'
import { createStore } from '../../../kit/store'
import { rules } from '../ai'
import { accountName } from '../core/accounts'
import { emptyData } from '../core/changes'
import type { Data, Goal, Group, Job, Profile, Settings } from '../core/types'
import { exampleData } from '../example'
import { HOLDING, LOOKS } from '../pipeArt'

const setup = (d: Data = exampleData()) => {
  const store = createStore(d), apps: Apps = { Bucketwise: { ...rules, store } }
  return { store, apps }
}
const step = (name: string, details: Record<string, unknown>): Step => ({ app: 'Bucketwise', do: name, with: details })
const lines = (...steps: Step[]) => linesOf(setup().apps, steps)

it('shows a new monthly amount and changes nothing until it is accepted', () => {
  const { store, apps } = setup(), before = store.get(), steps = [step('set_group_amount', { group: 'food', amount: 512 })]
  expect(linesOf(apps, steps)).toMatchObject([{ what: 'Food', now: '$512 a month' }])
  expect(store.get()).toBe(before)
  const was = make(apps, steps)
  expect(Object.values(store.get().budgets)).toContain(512)
  undo(apps, was)
  expect(rules.lines(before, store.get())).toEqual([])
})
it('keeps payments that arrived after a change when it is undone', () => {
  const { store, apps } = setup(), was = make(apps, [step('set_plan', { inflation_percent: 4 })])
  store.set((d) => ({ ...d, transactions: [{ ...d.transactions[0], id: 'new' }, ...d.transactions] }))
  undo(apps, was)
  expect(store.get().transactions[0].id).toBe('new')
  expect(store.get().settings.inflationPct).toBe(exampleData().settings.inflationPct)
})
it('adds a goal, then changes and moves it', () => {
  const add = step('save_goal', { name: 'Car', amount: 9000, by: '2098-06' })
  expect(lines(add)).toEqual([{ what: 'Car', was: '', now: 'New bucket, $9,000 by Jun 2098' }])
  expect(lines(add, step('save_goal', { goal: 'car', monthly: 200 }))[0].now).toContain('$200 a month')
  const { apps } = setup(), after = tryOut(apps, [add, step('move_goal', { goal: 'Car', place: 1 })]).get('Bucketwise') as Data
  expect(after.goals[0].name).toBe('Car')
})
it('refuses what the screens would refuse', () => {
  const bad: [string, Record<string, unknown>, RegExp][] = [
    ['save_goal', { name: 'Late', amount: 10, by: '2020-01' }, /not passed/],
    ['save_goal', { name: 'Both', amount: 10, by: '2098-01', monthly: 5 }, /either/],
    ['save_goal', { name: 'Trip', amount: 10, by: '2098-01', yearly_return: 5 }, /long-term/],
    ['save_job', { name: 'New' }, /pay/],
    ['set_group_amount', { group: 'Nothing like it', amount: 5 }, /There is no group/],
    ['set_group_amount', { group: 'Food', amount: -5 }, /from 0/],
    ['set_group_amount', { group: 'Food', amount: '5' }, /a number/],
    ['set_group_amount', { group: 'Food' }, /Missing: amount/],
    ['set_group_amount', { group: 'Food', amount: 5, sneaky: 1 }, /no "sneaky"/],
    ['set_taxes', { state: 'Atlantis' }, /one of/],
    ['set_taxes', { tax_year: 2026.5 }, /whole/],
    ['toString', {}, /no change called/],
  ]
  for (const [name, details, why] of bad) expect(() => lines(step(name, details)), name).toThrow(why)
  expect(() => linesOf(setup().apps, [{ app: 'constructor', do: 'x', with: {} }])).toThrow(Unclear)
  expect(() => check({}, null)).toThrow(Unclear)
})
it('says every difference each kind of change makes', () => {
  const d = exampleData(), job = d.profile.jobs[0].name, group = d.groups[1].name, shop = d.transactions.find((t) => t.name.length > 4 && /^[A-Za-z' ]+$/.test(t.name) && !/zelle|venmo|check|payment/i.test(t.name))!
  const all: Step[] = [
    step('save_group', { name: 'Pets', kinds: ['Medical'], amount: 60 }), step('save_group', { group, name: 'Renamed' }), step('delete_group', { group: d.groups[2].name }),
    step('delete_goal', { goal: d.goals[0].name }), step('sort_name', { name: shop.name, group: 'Left out' }), step('sort_payments', { payments: [d.transactions[0].id], group: 'Left out' }),
    step('save_job', { job, pay: 123456 }), step('save_job', { name: 'Side job', pay: 5000, self_employed: true }), step('delete_job', { job }),
    step('set_taxes', { state: 'New York', new_york_city: true, filing: 'Married, together', children: 2 }), step('set_plan', { bonuses_to_goals: !d.settings.bonusToGoals }),
  ]
  for (const s of all) expect(lines(s).length, s.do).toBeGreaterThan(0)
  expect(new Set(all.map((s) => s.do)).size + 3).toBe(Object.keys(rules.actions).length) // The other three are tested above.
  expect(lines(step('set_taxes', { state: 'Texas' }))).toHaveLength(1)
})
// A list for every kind of setting. TypeScript fails here when one is added and nobody says how to ask for it.
it('lets you ask for every setting there is', () => {
  const d: Data = { ...exampleData(), profile: { ...exampleData().profile, state: 'NY', status: 'joint' } }
  const goal = d.goals.find((g) => g.kind === 'long')!.name, job = d.profile.jobs[0].name, group = d.groups[0].name
  const after = (s: Step) => tryOut(setup(d).apps, [s]).get('Bucketwise') as Data
  const taxes = (details: Record<string, unknown>) => step('set_taxes', details), g = (details: Record<string, unknown>) => step('save_goal', { goal, ...details }), j = (details: Record<string, unknown>) => step('save_job', { job, ...details })
  const settings: Record<keyof Settings, Step> = { inflationPct: step('set_plan', { inflation_percent: 7 }), bonusToGoals: step('set_plan', { bonuses_to_goals: !d.settings.bonusToGoals }), spendingMonths: step('set_plan', { usual_months: 9 }) }
  const profile: Record<Exclude<keyof Profile, 'jobs'>, Step> = {
    taxYear: taxes({ tax_year: d.profile.taxYear === 2026 ? 2027 : 2026 }), status: taxes({ filing: 'Single' }), kids: taxes({ children: 5 }), state: taxes({ state: 'Texas' }), nyc: taxes({ new_york_city: !d.profile.nyc }), localPct: taxes({ city_or_county_percent: 3.3 }),
    over50You: taxes({ over_50: !d.profile.over50You }), over50Spouse: taxes({ spouse_over_50: !d.profile.over50Spouse }), otherIncome: taxes({ other_income: 1234 }), propertyTax: taxes({ property_tax: 1234 }), itemized: taxes({ other_deductions: 1234 }),
  }
  const was = d.goals.find((x) => x.name === goal)!, own = d.profile.jobs[0], other = d.accounts.find((a) => a.type !== 'credit' && a.type !== 'loan' && a.id !== was.accountId)!
  const goals: Record<Exclude<keyof Goal, 'id'>, Step> = {
    name: g({ name: 'New name' }), kind: g({ type: 'bucket' }), mode: g(was.mode === 'target' ? { monthly: 50 } : { amount: 5000, by: '2098-01' }), target: g({ amount: 12345 }), targetDate: g({ by: '2098-02' }), monthlyAmount: g({ monthly: 77 }),
    saved: g({ saved: 321, whole_account: false }), accountId: g({ account: accountName(other) }), wholeAccount: g({ account: accountName(other), whole_account: !was.wholeAccount }), returnPct: g({ yearly_return: 9.5 }), inflate: g({ in_todays_money: !was.inflate }), payroll: g({ workplace_retirement: !was.payroll }),
  }
  const jobs: Record<Exclude<keyof Job, 'id'>, Step> = {
    name: j({ name: 'New name' }), who: j({ spouse: own.who === 'you' }), kind: j({ self_employed: own.kind !== 'self' }), amount: j({ pay: 77777 }), unit: j({ per: own.unit === 'year' ? 'hour' : 'year', pay: 50, hours_a_week: 40 }), hoursPerWeek: j({ per: 'hour', pay: 50, hours_a_week: 31 }), bonus: j({ bonus: 4321 }),
    bonusMonth: j({ bonus: 10, bonus_month: own.bonusMonth === 5 ? 'June' : 'May' }), retirementPct: j({ retirement_percent: 13 }), retirementRoth: j({ roth: !own.retirementRoth }), matchPct: j({ match_percent: 11 }), healthMonthly: j({ health_monthly: 99 }), hsaMonthly: j({ hsa_monthly: 98 }), afterTaxMonthly: j({ after_tax_monthly: 97 }),
  }
  const groups: Record<Exclude<keyof Group, 'id'>, Step> = { name: step('save_group', { group, name: 'New name' }), look: step('save_group', { group, character: 'Plane' }), holds: step('save_group', { group, kinds: [] }) }
  const same = <T extends { id: string }>(list: T[], id: string) => list.find((x) => x.id === id)
  const parts: [object, Record<string, Step>, (d: Data) => object | undefined][] = [
    [d.settings, settings, (x) => x.settings], [d.profile, profile, (x) => x.profile], [was, goals, (x) => same(x.goals, was.id)], [own, jobs, (x) => same(x.profile.jobs, own.id)], [d.groups[0], groups, (x) => same(x.groups, d.groups[0].id)],
  ]
  for (const [before, all, find] of parts) {
    for (const [key, s] of Object.entries(all)) {
      const now = after(s)
      expect((find(now) as Record<string, unknown>)[key], key).not.toEqual((before as Record<string, unknown>)[key])
      expect(rules.lines(d, now).length, `${key} is shown`).toBeGreaterThan(0)
    }
  }
})
it('takes choices back, as the screens can', () => {
  const { store, apps } = setup(), d = store.get(), shop = d.transactions.find((t) => t.name.length > 4 && /^[A-Za-z' ]+$/.test(t.name) && !/zelle|venmo|check|payment/i.test(t.name))!
  make(apps, [step('sort_name', { name: shop.name, group: 'Left out' }), step('sort_payments', { payments: [d.transactions[0].id], group: 'Left out' })])
  make(apps, [step('sort_name', { name: shop.name, group: 'automatic' }), step('sort_payments', { payments: [d.transactions[0].id], group: 'Automatic' })])
  expect(rules.lines(d, store.get())).toEqual([])
  const goal = d.goals.find((g) => g.accountId)!
  expect((tryOut(apps, [step('save_goal', { goal: goal.name, account: 'None', saved: 10 })]).get('Bucketwise') as Data).goals.find((g) => g.id === goal.id)).toMatchObject({ accountId: null, wholeAccount: false, saved: 10 })
  expect(() => lines(step('save_goal', { goal: goal.name, account: 'None', whole_account: true }))).toThrow(/which account/)
})
it('sorts many payments at once, and says it in one line', () => {
  const some = exampleData(), list = Array.from({ length: 5 }, (_, i) => ({ ...some.transactions[0], accountId: 'checking', id: `e${i}`, name: `E-TRANSFER ***aB${i}`, amount: -10, category: 'transfer', date: `2026-11-0${i + 1}`, ownCategory: undefined }))
  const { apps } = setup({ ...some, transactions: [...some.transactions, ...list] }), sort = (n: number) => step('sort_payments', { payments: list.slice(0, n).map((t) => t.id), group: 'Other money in' })
  expect(linesOf(apps, [sort(5)])).toEqual([{ what: 'E-transfer, 5 payments from Nov 1 to Nov 5, $50 in all', was: 'Not sorted yet', now: 'Other money in' }])
  const food = some.transactions.find((t) => t.category === 'dining' || t.category === 'groceries')!
  expect(linesOf(apps, [step('sort_payments', { payments: [food.id], group: 'Fun' })])[0]).toMatchObject({ was: 'Food, sorted by the app', now: 'Fun' })
  make(apps, [step('sort_payments', { payments: [food.id], group: 'Fun' })])
  expect(linesOf(apps, [step('sort_payments', { payments: [food.id], group: 'Automatic' })])[0]).toMatchObject({ was: 'Fun', now: 'Food, sorted by the app' })
  expect(linesOf(apps, [sort(2)]).map((l) => l.what)).toEqual(['E-transfer, $10 on Nov 1', 'E-transfer, $10 on Nov 2'])
  expect(() => linesOf(apps, [step('sort_payments', { payments: ['e0', 'nope'], group: 'Food' })])).toThrow(/no payment with the id "nope"/)
})
it('gives a new group a character that suits it', () => {
  const d = { ...exampleData(), groups: exampleData().groups.slice(0, 3) }
  const added = (details: Record<string, unknown>) => (tryOut(setup(d).apps, [step('save_group', { name: 'New', ...details })]).get('Bucketwise') as Data).groups.at(-1)!.look
  expect(added({ kinds: ['Travel'] })).toBe('travel')
  expect(added({ kinds: ['Travel'], character: 'Balloon' })).toBe('balloon')
  expect(Object.keys(HOLDING)).toEqual(Object.keys(LOOKS))
})
it('shows changes smaller than a dollar', () => {
  const job = exampleData().profile.jobs[0].name
  expect(lines(step('save_job', { job, health_monthly: 165.4 }))).toEqual([{ what: `${job}: health premiums`, was: '$165 a month', now: '$165.40 a month' }])
})
it('works before anything is filled in', () => {
  const { apps } = setup(emptyData())
  expect(JSON.stringify(rules.setup(emptyData()))).not.toMatch(/NaN|undefined/)
  expect(linesOf(apps, [step('save_job', { name: 'Work', pay: 80000 })])).toEqual([{ what: 'Work', was: '', now: 'New job, $80,000 a year' }])
})
it("reads changes out of Claude's answer, and nothing else", () => {
  const change = { app: 'Bucketwise', do: 'set_plan', with: { inflation_percent: 3 } }
  expect(readSteps(`Sure.\n\`\`\`json\n${JSON.stringify({ changes: [change] })}\n\`\`\`\nDone.`)).toEqual([change])
  expect(readSteps(JSON.stringify({ changes: [change] }))).toEqual([change])
  for (const text of ['', 'Hello', '{"changes":[]}', '{"changes":[{"app":1}]}', '{"changes":[null]}', '{broken', 'null']) expect(readSteps(text), text).toBeNull()
})
it('leaves single payments out of what it copies for Claude', () => {
  const d = exampleData(), { apps } = setup(d), text = forClaude(apps, 'Hi')
  expect(text.startsWith('Hi')).toBe(true)
  for (const t of d.transactions) expect(text).not.toContain(t.id)
})

afterEach(() => vi.unstubAllGlobals())
const reply = (stop_reason: string, content: object[]) => ({ ok: true, status: 200, json: async () => ({ stop_reason, content }) })
const use = (name: string, input: object, id = name) => ({ type: 'tool_use', id, name: `Bucketwise-${name}`, input })
const talk = (...replies: object[]) => {
  const sent: any[] = []
  vi.stubGlobal('fetch', async (_url: string, init: { body: string }) => {
    sent.push(JSON.parse(init.body))
    return replies.shift()
  })
  return sent
}
const base = (apps: Apps) => ({ key: 'k', apps, history: [], text: 'Lower food', details: false, signal: new AbortController().signal })

it('collects suggestions from Claude without making them, and lets it fix a mistake', async () => {
  const { store, apps } = setup(), before = store.get()
  const sent = talk(
    reply('tool_use', [{ type: 'thinking', thinking: '', signature: 's' }, use('set_group_amount', { group: 'Snacks', amount: 5 }, 'a'), use('set_group_amount', { group: 'Food', amount: 400 }, 'b')]),
    reply('end_turn', [{ type: 'text', text: 'Food goes to $400.' }]),
  )
  const got = await ask(base(apps))
  expect(got).toMatchObject({ text: 'Food goes to $400.', steps: [step('set_group_amount', { group: 'Food', amount: 400 })] })
  expect(store.get()).toBe(before)
  const results = sent[1].messages.at(-1).content
  expect(results.map((r: any) => [r.tool_use_id, r.is_error])).toEqual([['a', true], ['b', false]])
  expect(sent[1].messages.slice(0, sent[0].messages.length)).toEqual(sent[0].messages) // Only ever added to.
  expect(sent[1].messages[1].content[0]).toEqual({ type: 'thinking', thinking: '', signature: 's' })
  expect(sent[1].tools).toEqual(sent[0].tools)
})
it('looks at payments only when allowed', async () => {
  const { apps } = setup()
  let sent = talk(reply('tool_use', [use('find_payments', {})]), reply('end_turn', []))
  await ask(base(apps))
  expect(sent[0].tools.some((t: any) => t.name.endsWith('find_payments'))).toBe(false)
  expect(sent[1].messages.at(-1).content[0]).toMatchObject({ is_error: true })
  sent = talk(reply('tool_use', [use('find_payments', { group: 'Food' })]), reply('end_turn', []))
  await ask({ ...base(apps), details: true })
  const found = JSON.parse(sent[1].messages.at(-1).content[0].content)
  expect(found.payments.length).toBeGreaterThan(0)
  expect(found.payments.every((p: any) => p.group === 'Food')).toBe(true)
})
it('adds payments up over a longer time', () => {
  const d = exampleData(), look = (v: Record<string, string>) => rules.find!.run(d, v) as any
  const all = look({ group: 'Food' }), months = Object.keys(all.by_month).sort()
  expect(months.length).toBeGreaterThan(1)
  expect(Object.values<number>(all.by_month).reduce((a, b) => a + b, 0)).toBeCloseTo(all.total, 1)
  expect(Object.keys(look({ group: 'Food', since: months[1] }).by_month)).not.toContain(months[0])
  expect(Object.keys(look({ group: 'Food', until: months[0] }).by_month)).toEqual([months[0]])
  expect(look({ account: 'credit' }).payments.every((t: any) => /credit/i.test(t.account))).toBe(true)
})
it('lets a long web search go on, and says where the answer came from', async () => {
  const { apps } = setup(), search = { type: 'server_tool_use', id: 's', name: 'web_search', input: {} }
  const from = { type: 'web_search_result_location', url: 'https://example.com/a', title: 'Rates today' }
  const sent = talk(
    reply('pause_turn', [search]),
    reply('end_turn', [{ type: 'text', text: 'Rates are about ' }, { type: 'text', text: '4%', citations: [from, from] }, { type: 'text', text: '.' }]),
  )
  expect(await ask(base(apps))).toMatchObject({ text: 'Rates are about 4%.', sources: [{ title: 'Rates today', url: 'https://example.com/a' }] })
  expect(sent[1].messages.at(-1)).toEqual({ role: 'assistant', content: [search] })
})
it('explains problems in plain words', async () => {
  const { apps } = setup(), fail = (status: number) => ({ ok: false, status, json: async () => ({ error: {} }) })
  for (const [answer, why] of [[fail(401), /key/], [fail(429), /busy/], [reply('refusal', []), /can't help/], [reply('max_tokens', []), /too much/]] as const) {
    talk(answer)
    await expect(ask(base(apps))).rejects.toThrow(why)
  }
  talk(...Array.from({ length: 20 }, () => reply('tool_use', [use('set_plan', {})])))
  await expect(ask(base(apps))).rejects.toThrow(ClaudeError)
})
