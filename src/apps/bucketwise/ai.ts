import { action, find, Unclear, type AppRules, type Line } from '../../kit/actions'
import { MONTHS, monthName, shortDay, today } from '../../kit/date'
import { cents, dollars, newId, plural } from '../../kit/text'
import { accountName } from './core/accounts'
import { MOST_GROUPS } from './core/groups'
import { addMonths, goalKind, goalProblem, isBucket, newGoal, savedFor } from './core/plan'
import { jobProblem, newJob, STATUSES, withStatus } from './core/profile'
import { canRepeat, isSavings, monthOf, nameKey, tidy } from './core/sort'
import { CATEGORIES, INCOME, NOT_COUNTED } from './core/spending'
import { STATES, TAX_YEARS } from './core/tax'
import type { Data, Goal, Group, Job, Profile, Transaction } from './core/types'
import { freeLook, HOLDING } from './pipeArt'
import { deleteGoal, deleteGroup, restoreChoices, saveGoal, saveGroup, setBudget, setCategory, setProfile, setRule, setSettings } from './core/changes'
import { headline, planOf, spendingOf } from './core/work'

// Bucketwise for an AI, in the app or on a server: what it can see, and every change it can suggest. All of it goes through the same rules as the screens.

const { other: _other, ...KINDS } = CATEGORIES
const { bucket: _bucket, ...ELSEWHERE } = NOT_COUNTED

const right = (problem: string) => {
  if (problem) throw new Unclear(problem)
}
const sure = <T>(value: T | undefined, problem: string): T => {
  if (value === undefined) throw new Unclear(problem)
  return value
}
const free = (list: { id: string; name: string }[], name: string, id: string) => right(list.some((x) => x.id !== id && x.name.toLowerCase() === name.toLowerCase()) ? `There already is one called "${name}".` : '')
const byLabel = (labels: Record<string, string>, label: string) => Object.keys(labels).find((k) => labels[k].toLowerCase() === label.trim().toLowerCase())

/** Only what was asked for, under the names the data uses. */
const given = <T extends object>(change: { [K in keyof T]?: T[K] | undefined }): Partial<T> => Object.fromEntries(Object.entries(change).filter(([, v]) => v !== undefined)) as Partial<T>

const holders = (d: Data) => d.accounts.filter((a) => a.type !== 'credit' && a.type !== 'loan').map((a) => ({ ...a, name: accountName(a) }))
/** Where a payment can go: one of your groups, or money that isn't spending. */
const places = (d: Data) => {
  const also = Object.entries({ ...INCOME, ...ELSEWHERE }).filter(([, label]) => !d.groups.some((g) => g.name.toLowerCase() === label.toLowerCase()))
  return [...d.groups, ...also.map(([id, label]) => ({ id, name: label }))]
}
const placeFor = (d: Data, name: string) => find<{ id: string; name: string }>(places(d), name, 'group').id
/** The same, or back to where the app would put it by itself. */
const AUTOMATIC = 'Automatic', NONE = 'None'
const choices = (d: Data) => [...places(d), ...(d.groups.some((g) => g.name.toLowerCase() === 'automatic') ? [] : [{ id: '', name: AUTOMATIC }])]
const choiceFor = (d: Data, name: string) => find<{ id: string; name: string }>(choices(d), name, 'group').id || null
const holdersOrNone = (d: Data) => [...holders(d), { id: '', name: NONE }]
const groups = (d: Data) => d.groups, goals = (d: Data) => d.goals, jobsOf = (d: Data) => d.profile.jobs
const paid = (d: Data, id: string) => sure(d.transactions.find((t) => t.id === id), `There is no payment with the id "${id}".`)

const actions: AppRules<Data>['actions'] = {
  set_group_amount: action('Sets how much a spending group may cost each month. Use it to raise, lower or clear a budget.', {
    group: { kind: 'text', of: groups, about: "The group's name.", needed: true },
    amount: { kind: 'number', orNone: true, about: 'Dollars a month. Null goes back to what is usually spent.', needed: true },
  }, (d: Data, v) => setBudget(find(d.groups, v.group, 'group').id, v.amount)(d)),

  save_group: action('Adds a spending group, or renames one or changes which kinds of spending go in it by themselves.', {
    group: { kind: 'text', of: groups, about: 'The group to change. Leave it out to add a new one.' },
    name: { kind: 'text', about: 'Its new name. Needed for a new group.' },
    kinds: { kind: 'list', options: Object.values(KINDS), about: 'All kinds of spending that belong in it. A kind leaves the group it was in. Replaces the current list.' },
    amount: { kind: 'number', about: 'Dollars a month.' },
    character: { kind: 'text', options: Object.values(HOLDING), about: 'Its character in the drawing, by what it holds. A new group gets a fitting one by itself.' },
  }, (d: Data, v) => {
    const old = v.group === undefined ? null : find(d.groups, v.group, 'group')
    if (!old && d.groups.length >= MOST_GROUPS) throw new Unclear(`There is room for ${MOST_GROUPS} groups. Change or delete one first.`)
    const name = sure(v.name ?? old?.name, 'A new group needs a name.')
    const holds = v.kinds ? v.kinds.map((label) => byLabel(KINDS, label)!) : (old?.holds ?? [])
    const look = (v.character && byLabel(HOLDING, v.character)) ?? old?.look ?? freeLook(holds, d.groups)
    const group: Group = { id: old?.id ?? `g-${newId()}`, look, name, holds }
    free(d.groups, name, group.id)
    return saveGroup(group, v.amount ?? d.budgets[group.id] ?? null)(d)
  }),

  delete_group: action('Deletes a spending group. Its payments then wait to be sorted again.', { group: { kind: 'text', of: groups, about: "The group's name.", needed: true } }, (d: Data, v) => {
    if (d.groups.length < 2) throw new Unclear('At least one group has to stay.')
    return deleteGroup(find(d.groups, v.group, 'group').id)(d)
  }),

  save_goal: action('Adds a savings goal or changes one. Use it for a new target, date, account or name.', {
    goal: { kind: 'text', of: goals, about: 'The goal to change. Leave it out to add a new one.' },
    name: { kind: 'text', about: 'Its new name. Needed for a new goal.' },
    type: { kind: 'text', options: ['bucket', 'long-term'], about: 'bucket: money set aside to spend, such as a vacation or a rainy day. long-term: a house, retirement.' },
    amount: { kind: 'number', about: 'Dollars needed in all, for a goal with a date.' },
    by: { kind: 'month', about: 'When it should be ready.' },
    monthly: { kind: 'number', about: 'A fixed number of dollars every month, in place of an amount and a date.' },
    account: { kind: 'text', of: holdersOrNone, about: 'The account the money is in. None takes it off its account.' },
    whole_account: { kind: 'yes', about: 'The whole balance of that account belongs to this goal.' },
    saved: { kind: 'number', about: 'Dollars saved so far, when it does not follow a whole account.' },
    yearly_return: { kind: 'number', max: 20, about: 'Expected return in percent a year. Long-term only.' },
    in_todays_money: { kind: 'yes', about: 'The amount should grow with inflation. Long-term only.' },
    workplace_retirement: { kind: 'yes', about: 'Retirement money taken from pay counts toward it. Long-term only.' },
  }, (d: Data, v) => {
    const old = v.goal === undefined ? undefined : find(d.goals, v.goal, 'goal'), day = today()
    let g: Goal = old ?? newGoal(newId(), day)
    if (v.type) g = { ...g, ...goalKind(g, v.type === 'bucket' ? 'bucket' : 'long') }
    if (g.kind === 'bucket' && (v.yearly_return || v.in_todays_money || v.workplace_retirement)) throw new Unclear('Returns, inflation and workplace retirement are only for long-term goals.')
    if (v.monthly !== undefined && (v.amount !== undefined || v.by !== undefined)) throw new Unclear('A goal has either an amount and a month, or a monthly amount.')
    if (v.account !== undefined) {
      const account = find(holdersOrNone(d), v.account, 'account')
      if (!account.id && v.whole_account) throw new Unclear('Say which account it is.')
      g = !('type' in account) ? { ...g, accountId: null, wholeAccount: false } : { ...g, accountId: account.id, wholeAccount: v.whole_account ?? (isSavings(account) && !d.goals.some((x) => x.id !== g.id && x.accountId === account.id)) }
    } else if (v.whole_account && !g.accountId) throw new Unclear('Say which account it is.')
    g = {
      ...g,
      ...given<Goal>({ name: v.name, target: v.amount, targetDate: v.by, monthlyAmount: v.monthly, wholeAccount: v.whole_account, saved: v.saved, returnPct: v.yearly_return, inflate: v.in_todays_money, payroll: v.workplace_retirement }),
      ...(v.monthly !== undefined ? { mode: 'monthly' as const } : v.amount !== undefined || v.by !== undefined ? { mode: 'target' as const } : {}),
    }
    if (v.saved !== undefined && g.wholeAccount && g.accountId) throw new Unclear('This goal follows the whole account, so its saved amount is the balance.')
    right(goalProblem(g, day, old))
    free(d.goals, g.name, g.id)
    return saveGoal(g)(d)
  }),

  delete_goal: action('Deletes a savings goal.', { goal: { kind: 'text', of: goals, about: "The goal's name.", needed: true } }, (d: Data, v) => deleteGoal(find(d.goals, v.goal, 'goal').id)(d)),

  move_goal: action('Changes how important a goal is. Goals higher in the list get money first.', {
    goal: { kind: 'text', of: goals, about: "The goal's name.", needed: true },
    place: { kind: 'number', whole: true, min: 1, about: 'Its new place in the list. 1 is the most important.', needed: true },
  }, (d: Data, v) => {
    const goal = find(d.goals, v.goal, 'goal'), goals = d.goals.filter((g) => g.id !== goal.id)
    goals.splice(Math.round(v.place) - 1, 0, goal)
    return { ...d, goals }
  }),

  sort_name: action('Puts every payment with the same name in one group, now and later. Use it for "always put this shop in that group". Automatic forgets that rule.', {
    name: { kind: 'text', about: 'The payment name, as it is shown.', needed: true },
    group: { kind: 'text', of: choices, about: 'A group, a kind of money that is not spending, or Automatic.', needed: true },
  }, (d: Data, v) => {
    const key = nameKey(v.name), like = d.transactions.find((t) => nameKey(t.name) === key || tidy(t.name).toLowerCase() === v.name.toLowerCase())
    if (!like) throw new Unclear(`No payment is called "${v.name}".`)
    if (!canRepeat(like.name)) throw new Unclear(`"${v.name}" could be anyone, so a rule for that name would be wrong. Sort those payments with sort_payments.`)
    const place = choiceFor(d, v.group)
    return place ? setRule(like.name, place)(d) : setCategory(like.id, null, true)(d)
  }),

  sort_payments: action('Puts one or more payments in a group, without a rule for later ones. Automatic takes back what was chosen for them, and any rule for their names.', {
    payments: { kind: 'list', about: 'The ids of the payments, from find_payments. All that go in the same group, at most 100 at a time.', needed: true },
    group: { kind: 'text', of: choices, about: 'A group, a kind of money that is not spending, or Automatic.', needed: true },
  }, (d: Data, v) => {
    const place = choiceFor(d, v.group)
    return v.payments.reduce((now, id) => setCategory(paid(d, id).id, place)(now), d)
  }),

  save_job: action('Adds a job or changes one: pay, bonus, and what is taken out of the paycheck.', {
    job: { kind: 'text', of: jobsOf, about: 'The job to change. Leave it out to add a new one.' },
    name: { kind: 'text', about: 'Its new name.' },
    self_employed: { kind: 'yes', about: 'Self-employed. The pay is then the yearly profit.' },
    spouse: { kind: 'yes', about: "It is the spouse's job." },
    pay: { kind: 'number', about: 'Dollars before tax, a year or an hour.' },
    per: { kind: 'text', options: ['year', 'hour'], about: 'What the pay is for.' },
    hours_a_week: { kind: 'number', max: 168, about: 'For hourly pay.' },
    bonus: { kind: 'number', about: 'Yearly bonus before tax.' },
    bonus_month: { kind: 'text', options: MONTHS, about: 'When the bonus is paid.' },
    retirement_percent: { kind: 'number', max: 100, about: 'Share of pay put into workplace retirement.' },
    roth: { kind: 'yes', about: 'That retirement money is Roth, so taxed now.' },
    match_percent: { kind: 'number', max: 100, about: 'What the employer adds, as a share of pay.' },
    health_monthly: { kind: 'number', about: 'Medical, dental and vision premiums a month.' },
    hsa_monthly: { kind: 'number', about: 'Health savings account money a month.' },
    after_tax_monthly: { kind: 'number', about: 'Anything else taken from pay after tax, a month.' },
  }, (d: Data, v) => {
    const { jobs } = d.profile, old = v.job === undefined ? undefined : find(jobs, v.job, 'job')
    const job: Job = {
      ...(old ?? { ...newJob(newId(), 'you'), name: 'Job' }),
      ...given<Job>({
        name: v.name, amount: v.pay, unit: v.per as Job['unit'], hoursPerWeek: v.hours_a_week, bonus: v.bonus, retirementPct: v.retirement_percent, retirementRoth: v.roth, matchPct: v.match_percent,
        healthMonthly: v.health_monthly, hsaMonthly: v.hsa_monthly, afterTaxMonthly: v.after_tax_monthly,
        kind: v.self_employed === undefined ? undefined : v.self_employed ? 'self' : 'w2', who: v.spouse === undefined ? undefined : v.spouse ? 'spouse' : 'you',
        bonusMonth: v.bonus_month ? MONTHS.indexOf(v.bonus_month) + 1 : undefined,
      }),
    }
    right(jobProblem(job))
    return setProfile({ ...d.profile, jobs: old ? jobs.map((j) => (j.id === job.id ? job : j)) : [...jobs, job] })(d)
  }),

  delete_job: action('Deletes a job.', { job: { kind: 'text', of: jobsOf, about: "The job's name.", needed: true } }, (d: Data, v) => {
    const { id } = find(d.profile.jobs, v.job, 'job')
    return setProfile({ ...d.profile, jobs: d.profile.jobs.filter((j) => j.id !== id) })(d)
  }),

  set_taxes: action('Changes what taxes are worked out from: where you live, how you file, other income and deductions.', {
    tax_year: { kind: 'number', whole: true, min: TAX_YEARS[0], max: TAX_YEARS.at(-1), about: 'The tax year.' },
    state: { kind: 'text', options: Object.values(STATES), about: 'The state you live in.' },
    filing: { kind: 'text', options: STATUSES.map(([, label]) => label), about: 'How you file.' },
    children: { kind: 'number', whole: true, max: 8, about: 'Children under 17.' },
    new_york_city: { kind: 'yes', about: 'Lives in New York City.' },
    city_or_county_percent: { kind: 'number', max: 10, about: 'City or county income tax in percent.' },
    over_50: { kind: 'yes', about: 'You are 50 or older.' },
    spouse_over_50: { kind: 'yes', about: 'Your spouse is 50 or older.' },
    other_income: { kind: 'number', about: 'Interest, rent and similar, a year.' },
    property_tax: { kind: 'number', about: 'Property tax a year.' },
    other_deductions: { kind: 'number', about: 'Mortgage interest, giving and other deductions, a year.' },
  }, (d: Data, v) => {
    const status = STATUSES.find(([, label]) => label === v.filing)?.[0], state = v.state && byLabel(STATES, v.state)
    let p: Profile = status ? { ...d.profile, ...withStatus(d.profile, status) } : d.profile
    if (v.children !== undefined && p.status === 'single' && v.children > 0) throw new Unclear('Children count when filing together or as head of household.')
    if (state) p = { ...p, state, nyc: false }
    if (v.new_york_city && p.state !== 'NY') throw new Unclear('New York City is only for people in New York.')
    p = {
      ...p,
      ...given<Profile>({
        taxYear: v.tax_year, kids: v.children === undefined ? undefined : Math.max(p.status === 'hoh' ? 1 : 0, Math.round(v.children)), nyc: v.new_york_city, localPct: v.city_or_county_percent, over50You: v.over_50, over50Spouse: v.spouse_over_50,
        otherIncome: v.other_income, propertyTax: v.property_tax, itemized: v.other_deductions,
      }),
    }
    return setProfile(p)(d)
  }),

  set_plan: action('Changes what the plan assumes.', {
    inflation_percent: { kind: 'number', max: 20, about: 'Inflation a year in percent.' },
    bonuses_to_goals: { kind: 'yes', about: 'Bonus money goes to unfinished goals.' },
    usual_months: { kind: 'number', whole: true, min: 1, max: 12, about: 'How many past full months count toward what is usually spent.' },
  }, (d: Data, v) => setSettings(given({ inflationPct: v.inflation_percent, bonusToGoals: v.bonuses_to_goals, spendingMonths: v.usual_months }))(d)),
}

const where = (d: Data, category: string | undefined) => d.groups.find((g) => g.id === category)?.name ?? { ...CATEGORIES, ...INCOME, ...NOT_COUNTED }[category ?? ''] ?? 'Not sorted'
/** Whole dollars when it is, and cents when it isn't, so no difference is hidden by rounding. */
const money = (n: number) => (Number.isInteger(n) ? dollars(n) : cents(n).replace('+', ''))
const yes = (v: boolean) => (v ? 'Yes' : 'No'), percent = (n: number) => `${n}%`, monthly = (n: number | null | undefined) => (n == null ? 'the usual amount' : `${money(n)} a month`)
const kinds = (holds: string[]) => holds.map((k) => CATEGORIES[k] ?? k).join(', ') || 'only what you put in it'

/** Everything that differs, worked out from the two versions themselves. */
function lines(a: Data, b: Data): Line[] {
  const out: Line[] = []
  const put = (what: string, was: string, now: string) => void (was !== now && out.push({ what, was, now }))
  const ids = (x: { id: string }[], y: { id: string }[]) => [...new Set([...x, ...y].map((g) => g.id))]

  for (const id of ids(a.groups, b.groups)) {
    const was = a.groups.find((g) => g.id === id), now = b.groups.find((g) => g.id === id), name = (now ?? was)!.name
    if (!was) out.push({ what: name, was: '', now: `New group, ${monthly(b.budgets[id])}, for ${kinds(now!.holds)}` })
    else if (!now) out.push({ what: name, was: 'Group', now: 'Deleted' })
    else {
      put(`${name}: name`, was.name, now.name)
      put(name, monthly(a.budgets[id]), monthly(b.budgets[id]))
      put(`${name}: what goes in`, kinds(was.holds), kinds(now.holds))
      put(`${name}: character`, HOLDING[was.look] ?? was.look, HOLDING[now.look] ?? now.look)
    }
  }
  const goal = (g: Goal) => (g.mode === 'monthly' ? monthly(g.monthlyAmount) : `${money(g.target)} by ${monthName(g.targetDate)}`)
  const kept = (g: Goal, d: Data) => (g.accountId ? `${g.wholeAccount ? 'All of' : `${money(g.saved)} in`} ${accountName(d.accounts.find((x) => x.id === g.accountId)) || 'an account'}` : `${money(g.saved)} saved`)
  for (const id of ids(a.goals, b.goals)) {
    const was = a.goals.find((g) => g.id === id), now = b.goals.find((g) => g.id === id), name = (now ?? was)!.name
    if (!was) out.push({ what: name, was: '', now: `New ${now!.kind === 'bucket' ? 'bucket' : 'long-term goal'}, ${goal(now!)}${now!.saved || now!.accountId ? `. ${kept(now!, b)}` : ''}` })
    else if (!now) out.push({ what: name, was: goal(was), now: 'Deleted' })
    else {
      put(`${name}: name`, was.name, now.name)
      put(name, goal(was), goal(now))
      put(`${name}: type`, was.kind === 'bucket' ? 'Bucket' : 'Long-term', now.kind === 'bucket' ? 'Bucket' : 'Long-term')
      put(`${name}: money so far`, kept(was, a), kept(now, b))
      put(`${name}: yearly return`, percent(was.returnPct), percent(now.returnPct))
      put(`${name}: grows with inflation`, yes(was.inflate), yes(now.inflate))
      put(`${name}: counts workplace retirement`, yes(was.payroll), yes(now.payroll))
    }
  }
  // Only the order, so a goal that came or went doesn't look like it moved the others.
  const both = (x: Goal[], y: Goal[]) => x.filter((g) => y.some((h) => h.id === g.id)).map((g) => g.id)
  if (both(a.goals, b.goals).join() !== both(b.goals, a.goals).join()) put('Goals, most important first', a.goals.map((g) => g.name).join(', '), b.goals.map((g) => g.name).join(', '))

  const job = (j: Job) => `${money(j.amount)} ${j.unit === 'hour' ? 'an hour' : 'a year'}`
  for (const id of ids(a.profile.jobs, b.profile.jobs)) {
    const was = a.profile.jobs.find((j) => j.id === id), now = b.profile.jobs.find((j) => j.id === id), name = (now ?? was)!.name
    if (!now) {
      out.push({ what: name, was: job(was!), now: 'Deleted' })
      continue
    }
    const from = was ?? newJob(id, 'you')
    if (was) put(`${name}: name`, was.name, now.name)
    if (!was) out.push({ what: name, was: '', now: `New job, ${job(now)}` })
    else put(name, job(was), job(now))
    put(`${name}: self-employed`, yes(from.kind === 'self'), yes(now.kind === 'self'))
    put(`${name}: whose`, from.who === 'you' ? 'Yours' : "Your spouse's", now.who === 'you' ? 'Yours' : "Your spouse's")
    if (now.unit === 'hour') put(`${name}: hours a week`, String(from.hoursPerWeek), String(now.hoursPerWeek))
    put(`${name}: bonus`, money(from.bonus), money(now.bonus))
    if (now.bonus) put(`${name}: bonus month`, MONTHS[from.bonusMonth - 1], MONTHS[now.bonusMonth - 1])
    put(`${name}: into retirement`, percent(from.retirementPct), percent(now.retirementPct))
    put(`${name}: Roth`, yes(from.retirementRoth), yes(now.retirementRoth))
    put(`${name}: employer match`, percent(from.matchPct), percent(now.matchPct))
    put(`${name}: health premiums`, monthly(from.healthMonthly), monthly(now.healthMonthly))
    put(`${name}: HSA`, monthly(from.hsaMonthly), monthly(now.hsaMonthly))
    put(`${name}: other after-tax`, monthly(from.afterTaxMonthly), monthly(now.afterTaxMonthly))
  }
  const p = a.profile, q = b.profile, filing = (x: Profile) => STATUSES.find(([k]) => k === x.status)![1]
  put('Tax year', String(p.taxYear), String(q.taxYear))
  put('State', STATES[p.state], STATES[q.state])
  put('New York City', yes(p.nyc), yes(q.nyc))
  put('Filing', filing(p), filing(q))
  put('Children under 17', String(p.kids), String(q.kids))
  put('City or county income tax', percent(p.localPct), percent(q.localPct))
  put('50 or older', yes(p.over50You), yes(q.over50You))
  put('Spouse 50 or older', yes(p.over50Spouse), yes(q.over50Spouse))
  put('Other income a year', money(p.otherIncome), money(q.otherIncome))
  put('Property tax a year', money(p.propertyTax), money(q.propertyTax))
  put('Other deductions a year', money(p.itemized), money(q.itemized))
  put('Inflation a year', percent(a.settings.inflationPct), percent(b.settings.inflationPct))
  put('Bonuses go to goals', yes(a.settings.bonusToGoals), yes(b.settings.bonusToGoals))
  put('Usual spending is averaged over', plural(a.settings.spendingMonths, 'month'), plural(b.settings.spendingMonths, 'month'))

  const gone = new Set(a.groups.filter((g) => !b.groups.some((h) => h.id === g.id)).map((g) => g.id)) // Already said above.
  for (const key of new Set([...Object.keys(a.rules), ...Object.keys(b.rules)])) {
    if (a.rules[key] === b.rules[key] || (gone.has(a.rules[key]) && !b.rules[key])) continue
    const name = b.transactions.find((t) => nameKey(t.name) === key)?.name
    put(`Every ${name ? tidy(name) : key}`, a.rules[key] ? where(a, a.rules[key]) : 'No rule', b.rules[key] ? where(b, b.rules[key]) : 'No rule')
  }
  if (a.transactions !== b.transactions) {
    const own = new Map(a.transactions.map((t) => [t.id, t.ownCategory])), ruled = new Set(Object.keys(b.rules).filter((k) => a.rules[k] !== b.rules[k]))
    const changed = b.transactions.filter((t) => {
      const was = own.get(t.id)
      return was !== t.ownCategory && !(was && gone.has(was)) && (t.ownCategory || !ruled.has(nameKey(t.name)))
    })
    const placed = (d: Data) => {
      const by = new Map(changed.length ? spendingOf(d, today()).sorted.map((t) => [t.id, t]) : [])
      return (id: string) => {
        const t = by.get(id)
        return !t || t.question ? 'Not sorted yet' : `${where(d, t.category)}${t.always ? ', by your rule' : t.chosen ? '' : ', sorted by the app'}`
      }
    }
    const before = placed(a), after = placed(b)
    // Many alike are one line, so you can still read it.
    const alike = new Map<string, Transaction[]>()
    for (const t of changed) {
      const key = [tidy(t.name), t.amount > 0, before(t.id), after(t.id)].join('|')
      alike.set(key, [...(alike.get(key) ?? []), t])
    }
    for (const all of alike.values()) {
      const [{ id, name }] = all, days = all.map((t) => t.date).sort(), sum = (list: Transaction[]) => money(Math.abs(list.reduce((n, t) => n + t.amount, 0)))
      const said = all.length > 3 ? [`${tidy(name)}, ${all.length} payments from ${shortDay(days[0])} to ${shortDay(days.at(-1)!)}, ${sum(all)} in all`] : all.map((t) => `${tidy(name)}, ${sum([t])} on ${shortDay(t.date)}`)
      for (const what of said) put(what, before(id), after(id))
    }
  }
  return out
}

const rounded = (n: number) => Math.round(n * 100) / 100

function outcome(d: Data): string {
  const day = today(), { plan, income, spend, started } = planOf(d, spendingOf(d, day).summary, day)
  if (!started) return `You plan to spend ${dollars(spend)} a month. No income is filled in yet.`
  const { long: [before, after], amount } = headline(plan)
  const late = plan.goals.filter((g) => g.goal.mode === 'target' && (g.status === 'late' || g.status === 'short')).map((g) => g.goal.name)
  return `Take-home pay is ${dollars(income.month.net)} a month and spending ${dollars(spend)}. ${before} ${dollars(amount)} ${after}.${late.length ? ` Behind: ${late.join(', ')}.` : ''}`
}

export const rules: AppRules<Data> = {
  about: 'Bucketwise is a personal money app. Spending goes in groups with a monthly amount. Savings goals share what is left of take-home pay, in order of importance. A bucket is a goal for money that will be spent soon; when it follows a whole account, that account counts as neither spending nor net savings. Plaid keys, connecting or disconnecting a bank, and erasing everything are done by hand, under Accounts.',
  shares: 'groups, goals, income, account balances and monthly totals',
  examples: ['Can I afford $300 a month for a car?', 'Lower Food to $500 a month'],
  actions,
  outcome,
  lines,
  restore: (before) => (d) => ({ ...restoreChoices(before)(d), profile: before.profile, settings: before.settings, goals: before.goals, groups: before.groups, budgets: before.budgets }),
  setup(d) {
    const day = today(), { sorted, summary } = spendingOf(d, day), { plan, income } = planOf(d, summary, day), now = day.slice(0, 7)
    const { jobs, taxYear, status, kids, state, nyc, localPct, over50You, over50Spouse, otherIncome, propertyTax, itemized } = d.profile
    const first = sorted.at(-1)?.date.slice(0, 7) ?? now
    return {
      today: day,
      groups: d.groups.map((g) => ({ name: g.name, monthly_amount: d.budgets[g.id] ?? null, usually: Math.round(summary.categories.find((c) => c.id === g.id)?.average ?? 0), kinds: g.holds.map((k) => CATEGORIES[k]), character: HOLDING[g.look] })),
      goals_most_important_first: plan.goals.map(({ goal: g, saved, required, funded, status: state, finish }) => ({
        name: g.name, type: g.kind === 'bucket' ? 'bucket' : 'long-term', ...(g.mode === 'monthly' ? { monthly: g.monthlyAmount } : { amount: g.target, by: g.targetDate }), saved: Math.round(saved),
        account: holders(d).find((a) => a.id === g.accountId)?.name ?? null, whole_account: g.wholeAccount, needs_monthly: Math.round(required), gets_monthly: Math.round(funded), state, ready_in: finish,
        ...(g.kind === 'long' && { yearly_return: g.returnPct, in_todays_money: g.inflate, workplace_retirement: g.payroll }),
      })),
      accounts: d.accounts.map((a) => ({ name: accountName(a), type: a.subtype ?? a.type, balance: Math.round(a.balance), in_canadian_dollars: a.canadian === undefined ? undefined : Math.round(a.canadian), not_in_a_goal: a.type === 'credit' || a.type === 'loan' ? undefined : Math.round(a.balance - d.goals.filter((g) => g.accountId === a.id).reduce((n, g) => n + savedFor(g, d.accounts), 0)), only_for_a_bucket: d.goals.some((g) => g.accountId === a.id && isBucket(g)) || undefined })),
      jobs: jobs.map((j) => ({ name: j.name, whose: j.who, self_employed: j.kind === 'self', pay: j.amount, per: j.unit, bonus: j.bonus, retirement_percent: j.retirementPct, match_percent: j.matchPct, health_monthly: j.healthMonthly, hsa_monthly: j.hsaMonthly, after_tax_monthly: j.afterTaxMonthly })),
      taxes: { tax_year: taxYear, filing: STATUSES.find(([k]) => k === status)![1], children: kids, state: STATES[state], new_york_city: nyc, city_or_county_percent: localPct, over_50: over50You, spouse_over_50: over50Spouse, other_income: otherIncome, property_tax: propertyTax, other_deductions: itemized },
      take_home_monthly: Math.round(income.month.net),
      plan: { inflation_percent: d.settings.inflationPct, bonuses_to_goals: d.settings.bonusToGoals, usual_months: d.settings.spendingMonths },
      recent_months: [0, 1, 2, 3].map((back) => addMonths(now, -back)).filter((m) => m >= first).map((m) => {
        const { spent, income: came, totals } = monthOf(sorted, m)
        return { month: m, so_far: m === now || undefined, money_in: Math.round(came), money_out: Math.round(spent), ...Object.fromEntries(d.groups.map((g) => [g.name, Math.round(totals[g.id] ?? 0)])) }
      }),
      payments_to_sort: sorted.filter((t) => t.question).length,
      outcome: outcome(d),
    }
  },
  find: {
    name: 'find_payments',
    what: 'payments',
    detail: 'name, date, amount and account',
    about: 'Looks up payments and adds them up, over everything the app has. Use it when the setup does not have the answer, such as for one shop or a longer time, or to sort payments that wait.',
    takes: {
      text: { kind: 'text', about: 'Part of the payment name.' },
      group: { kind: 'text', about: 'Only this group.' },
      month: { kind: 'month', about: 'Only this month.' },
      since: { kind: 'month', about: 'This month and later.' },
      until: { kind: 'month', about: 'This month and earlier.' },
      account: { kind: 'text', about: 'Part of the name of the account.' },
      to_sort: { kind: 'yes', about: 'Only payments that wait to be sorted.' },
    },
    run(d, v) {
      const { sorted } = spendingOf(d, today()), { text, group, month, since, until, account, to_sort } = v as { text?: string; group?: string; month?: string; since?: string; until?: string; account?: string; to_sort?: boolean }
      const place = group === undefined ? null : placeFor(d, group), like = text?.toLowerCase(), held = account?.toLowerCase()
      const holder = new Map(d.accounts.map((a) => [a.id, accountName(a)]))
      const list = sorted.filter((t) => (!like || `${tidy(t.name)} ${t.name}`.toLowerCase().includes(like)) && (!place || t.category === place) && (!month || t.date.startsWith(month)) && (!since || t.date.slice(0, 7) >= since) && (!until || t.date.slice(0, 7) <= until) && (!held || (holder.get(t.accountId) ?? '').toLowerCase().includes(held)) && (!to_sort || t.question))
      const add = (key: (t: (typeof list)[number]) => string) => {
        const sums = new Map<string, number>()
        for (const t of list) sums.set(key(t), (sums.get(key(t)) ?? 0) + t.amount)
        return [...sums].map(([k, n]) => [k, rounded(n)] as const)
      }
      return {
        found: plural(list.length, 'payment'),
        total: rounded(list.reduce((n, t) => n + t.amount, 0)),
        by_month: Object.fromEntries(add((t) => t.date.slice(0, 7))),
        most_by_name: Object.fromEntries(add((t) => tidy(t.name)).sort((a, b) => b[1] - a[1]).slice(0, 15)),
        note: 'Amounts are money out, in US dollars. Below zero is money in.' + (list.length > 80 ? ' Only the newest 80 are listed; the total covers all.' : ''),
        payments: list.slice(0, 80).map((t) => ({ id: t.id, date: t.date, name: tidy(t.name), amount: t.amount, in_canadian_dollars: t.canadian, group: t.question ? 'waits to be sorted' : where(d, t.category), bank_says: { ...CATEGORIES, ...INCOME, ...NOT_COUNTED }[t.bankSays], account: holder.get(t.accountId) ?? '' })),
      }
    },
  },
}
