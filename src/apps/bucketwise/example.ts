import type { Account, Data, Goal, Transaction } from './core/types'
import { addMonths } from './core/plan'
import { today } from '../../kit/date'
import { emptyData } from './store'

/** A made-up household, for looking around. */
export function exampleData(): Data {
  const data = emptyData()
  const now = new Date()
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  // Repeatable pseudo-random numbers, so the demo looks the same every time.
  let seedValue = 7
  const random = () => (seedValue = (seedValue * 16807) % 2147483647) / 2147483647
  const around = (n: number) => Math.round(n * (0.8 + random() * 0.4) * 100) / 100

  const account = (a: Omit<Account, 'itemId' | 'subtype'> & { subtype?: string }, itemId = 'bank'): Account => ({ subtype: null, itemId, ...a })
  data.example = true
  data.items = [
    { id: 'bank', institution: 'Sample Bank', kind: 'bank', error: null, lastSynced: now.toISOString(), cursor: null },
    { id: 'broker', institution: 'Sample Investments', kind: 'investment', error: null, lastSynced: now.toISOString(), cursor: null },
  ]
  data.accounts = [
    account({ id: 'checking', name: 'Checking', mask: '1044', type: 'depository', balance: 4210 }),
    account({ id: 'savings', name: 'Rainy day savings', mask: '2093', type: 'depository', subtype: 'savings', balance: 13_200 }),
    account({ id: 'away', name: 'Vacation savings', mask: '3310', type: 'depository', subtype: 'savings', balance: 1800 }),
    account({ id: 'card', name: 'Credit card', mask: '7781', type: 'credit', balance: 1312 }),
    account({ id: 'broker', name: 'Brokerage', mask: '6127', type: 'investment', balance: 4800 }, 'broker'),
    account({ id: 'k401', name: '401(k)', mask: '5520', type: 'investment', balance: 61_400 }, 'broker'),
  ]
  data.profile = {
    ...data.profile, status: 'single', state: 'CO', otherIncome: 600,
    jobs: [{
      id: 'job', name: 'Day job', who: 'you', kind: 'w2', amount: 98_000, unit: 'year', hoursPerWeek: 40, bonus: 6000, bonusMonth: 3,
      retirementPct: 8, retirementRoth: false, matchPct: 4, healthMonthly: 165, hsaMonthly: 100, afterTaxMonthly: 0,
    }],
  }

  const base: Omit<Goal, 'id' | 'name'> = {
    kind: 'bucket', mode: 'target', target: 0, targetDate: addMonths(month, 12), monthlyAmount: 0, saved: 0, accountId: 'savings',
    wholeAccount: false, returnPct: 0, inflate: false, payroll: false,
  }
  data.goals.push({ ...base, id: 'g1', name: 'Rainy day', target: 18_000, wholeAccount: true, targetDate: addMonths(month, 14) })
  data.goals.push({ ...base, id: 'g2', name: 'Italy trip', target: 4500, targetDate: addMonths(month, 9), accountId: 'away', wholeAccount: true })
  data.goals.push({
    ...base, id: 'g3', name: 'Retirement at 62', kind: 'long', target: 1_300_000, targetDate: addMonths(month, 12 * 29), accountId: 'k401',
    wholeAccount: true, returnPct: 7, inflate: true, payroll: true,
  })
  data.goals.push({ ...base, id: 'g4', name: 'House down payment', kind: 'long', target: 60_000, accountId: 'broker', wholeAccount: true, targetDate: addMonths(month, 36), returnPct: 3.5 })
  data.goals.push({ ...base, id: 'g5', name: 'Newer car', target: 9000, accountId: null, targetDate: addMonths(month, 20) })

  data.budgets = { 'g-housing': 1725, 'g-bills': 650, 'g-food': 620, 'g-transport': 90, 'g-personal': 200 }

  /** What the bank wrote, and where the shop is. */
  const from: Record<string, [string, string?]> = {
    'Neighborhood Market': ['NEIGHBORHOOD MKT #204 DENVER CO', 'Denver, CO'], 'Noodle House': ['TST* NOODLE HOUSE DENVER CO', 'Denver, CO'], 'Corner Coffee': ['SQ *CORNER COFFEE DENVER CO', 'Denver, CO'],
    'Fuel Stop': ['FUEL STOP 0091 AURORA CO', 'Aurora, CO'], 'Online Store': ['ONLINESTORE.EXAMPLE*7F2K', 'Online'], Streaming: ['STREAMING SUBSCRIPTION', 'Online'], 'Skyline Airlines': ['SKYLINE AIR 0062417733', 'Online'],
    'SQ *BLUE DOOR 0418': ['SQ *BLUE DOOR 0418 BOULDER CO', 'Boulder, CO'], 'Payroll Deposit': ['DIRECT DEP PAYROLL PPD'],
  }
  const list: Transaction[] = []
  let n = 0
  const add = (date: string, amount: number, name: string, category: string, accountId = 'card', ownCategory?: string) => {
    if (date <= today(now)) {
      list.push({ id: `t${n++}`, accountId, date, amount, name, category, pending: false, ...(from[name] && { text: from[name][0], ...(from[name][1] && { where: from[name][1] }) }), ...(ownCategory && { ownCategory }) })
    }
  }
  for (let back = 6; back >= 0; back--) {
    const m = addMonths(month, -back)
    const on = (d: number) => `${m}-${String(d).padStart(2, '0')}`
    add(on(1), 1725, 'Oakline Apartments', 'housing', 'checking')
    add(on(3), around(118), 'City Power', 'utilities', 'checking')
    add(on(5), 70, 'Fiber Internet', 'utilities')
    add(on(9), 45, 'Mobile Plan', 'utilities')
    add(on(12), 142, 'Auto Insurance', 'services')
    add(on(15), 260, 'Student Loan', 'loans', 'checking')
    add(on(2), 38, 'Climbing Gym', 'personal')
    add(on(20), 24.98, 'Streaming', 'fun')
    for (const d of [4, 11, 18, 25]) {
      add(on(d), around(96), 'Neighborhood Market', 'groceries')
      add(on(d + 1), around(34), 'Noodle House', 'dining')
      add(on(d + 2), around(16), 'Corner Coffee', 'dining')
    }
    for (const d of [7, 21]) add(on(d), around(41), 'Fuel Stop', 'transport')
    add(on(17), around(110), 'Online Store', 'shopping')
    if (back % 3 === 0) add(on(23), around(85), 'Dental Office', 'medical')
    for (const d of [14, 28]) add(on(d), -2752.4, 'Payroll Deposit', 'income', 'checking')
    // Money that only moves, seen from both sides.
    const bill = around(960)
    add(on(26), bill, 'CARD PAYMENT TO 7781', 'card', 'checking')
    add(on(27), -bill, 'Payment, thank you', 'card')
    add(on(15), 350, 'TRANSFER TO SAVINGS 2093', 'saving', 'checking')
    add(on(15), -350, 'TRANSFER FROM CHECKING 1044', 'transfer', 'savings')
    add(on(16), 200, 'INDEX FUND PURCHASE', 'invest', 'checking')
    // Money for the trip waits in its own account. Last month some of it paid for the flights.
    add(on(8), 300, 'TRANSFER TO SAVINGS 3310', 'saving', 'checking')
    add(on(8), -300, 'TRANSFER FROM CHECKING 1044', 'transfer', 'away')
    if (back === 1) {
      add(on(20), 1140, 'Skyline Airlines', 'travel')
      add(on(24), 1140, 'TRANSFER TO CHECKING 1044', 'transfer', 'away')
      add(on(24), -1140, 'TRANSFER FROM SAVINGS 3310', 'transfer', 'checking')
    }
    add(on(28), -9.12, 'Interest payment', 'interest', 'checking')
    if (back % 2 === 0) add(on(19), -32, 'Online Store', 'shopping')
    // What is left for you to sort is there from the first day of a month.
    const open = (d: number) => (back || on(d) <= today(now) ? on(d) : today(now))
    // Banks can't always tell what a shop sells.
    add(open(22), 64.5, 'SQ *BLUE DOOR 0418', 'other', 'card', back ? 'g-fun' : undefined)
    // Payments to a person can't be sorted by a computer. This month's are left for you.
    add(open(6), 45, 'ZELLE PAYMENT TO SAM', 'transfer', 'checking', back ? 'g-food' : undefined)
    add(open(2), -30, 'ZELLE PAYMENT FROM ALEX', 'transfer', 'checking', back ? 'g-food' : undefined)
  }
  data.transactions = list.sort((a, b) => b.date.localeCompare(a.date))
  return data
}
