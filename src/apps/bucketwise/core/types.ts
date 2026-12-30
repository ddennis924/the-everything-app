export type FilingStatus = 'single' | 'joint' | 'hoh'

export interface Job {
  id: string
  name: string
  who: 'you' | 'spouse'
  kind: 'w2' | 'self'
  /** W-2: gross pay. Self-employed: yearly profit after business costs. */
  amount: number
  unit: 'year' | 'hour'
  hoursPerWeek: number
  bonus: number
  /** 1-12 */
  bonusMonth: number
  retirementPct: number
  retirementRoth: boolean
  /** Employer contribution, as a percent of pay. */
  matchPct: number
  /** Pre-tax medical, dental and vision premiums, per month. */
  healthMonthly: number
  hsaMonthly: number
  /** Anything else taken from pay after tax, per month. */
  afterTaxMonthly: number
}

export interface Profile {
  taxYear: number
  status: FilingStatus
  /** Children under 17. */
  kids: number
  state: string
  nyc: boolean
  /** City or county income tax, as a percent of pay. */
  localPct: number
  over50You: boolean
  over50Spouse: boolean
  jobs: Job[]
  /** Interest, rent and other yearly income taxed at ordinary rates. */
  otherIncome: number
  /** Yearly property tax on your home. */
  propertyTax: number
  /** Other yearly itemized deductions, such as mortgage interest and giving. */
  itemized: number
}

export interface Goal {
  id: string
  name: string
  /** bucket = saving for something soon; long = retirement, house, college. */
  kind: 'bucket' | 'long'
  /** target = reach an amount by a date; monthly = put away a fixed amount every month. */
  mode: 'target' | 'monthly'
  target: number
  /** YYYY-MM */
  targetDate: string
  monthlyAmount: number
  /** Amount set aside so far. Ignored when wholeAccount is on. */
  saved: number
  accountId: string | null
  /** The linked account's full balance belongs to this goal. */
  wholeAccount: boolean
  returnPct: number
  /** The target is in today's money and should grow with inflation. */
  inflate: boolean
  /** Workplace retirement contributions count toward this goal. */
  payroll: boolean
}

export interface Settings {
  inflationPct: number
  bonusToGoals: boolean
  /** How many past full months the spending average covers. */
  spendingMonths: number
}

export interface Account {
  id: string
  itemId: string
  name: string
  mask: string | null
  type: string
  subtype: string | null
  /** In US dollars. */
  balance: number
  /** The balance in Canadian dollars, when the bank keeps it in those. */
  canadian?: number
}

export interface Item {
  id: string
  institution: string
  kind: 'bank' | 'investment'
  error: string | null
  lastSynced: string | null
  cursor: string | null
}

export interface Transaction {
  id: string
  accountId: string
  /** The day you paid, when the bank says. Otherwise the day it posted. */
  date: string
  /** In US dollars, with Plaid's sign: positive is money leaving the account. */
  amount: number
  /** The amount in Canadian dollars, when that is what was paid. */
  canadian?: number
  name: string
  /** What the bank wrote, when it says more than the name. */
  text?: string
  /** The shop's city, or Online. */
  where?: string
  category: string
  /** Where you put it, if you said so: a group, or a kind of money that isn't spending. */
  ownCategory?: string
  pending: boolean
}

/** A group of costs, set up by you. Each one is a character at the pipe, and every expense goes in one of them. */
export interface Group {
  id: string
  name: string
  /** Which character it is. */
  look: string
  /** The kinds of spending that go in by themselves. A kind is in one group at most. */
  holds: string[]
}

export interface CategorySpending {
  id: string
  label: string
  average: number
  planned: number | null
}

export interface SpendingSummary {
  /** Length of the period averaged, in months. 0 = no transactions. */
  months: number
  categories: CategorySpending[]
  /** Average monthly deposits categorized as income. */
  income: number
}

/** A bank sign-in that was started but not picked up yet. */
export interface PendingLink {
  linkToken: string
  url: string
  kind: Item['kind']
  /** Set when signing in to an existing connection again. */
  itemId?: string
  /** Set when the owner's Plaid account turned Canada down, so only American banks are listed. */
  noCanada?: boolean
}

/** Everything the app remembers. It is kept on the phone. */
export interface Data {
  version: 1
  profile: Profile
  settings: Settings
  goals: Goal[]
  groups: Group[]
  /** What each group may cost a month. */
  budgets: Record<string, number>
  /** Where you put every payment with the same name: a group, or a kind of money that isn't spending. */
  rules: Record<string, string>
  items: Item[]
  accounts: Account[]
  transactions: Transaction[]
  pending: PendingLink | null
  example: boolean
}
