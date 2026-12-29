import type { Account } from './types'

/** An account the way your bank shows it: its name and last four digits. */
export const accountName = (a: Pick<Account, 'name' | 'mask'> | undefined) => (a ? `${a.name}${a.mask ? ` ••${a.mask}` : ''}` : '')
