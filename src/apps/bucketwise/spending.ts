import { useStore } from '../../kit/store'
import { useToday } from '../../kit/useToday'
import { spendingOf, type Spending } from './core/work'
import { store } from './store'

/** Your transactions with what each one means, and what a normal month costs. */
export const useSpending = (): Spending => spendingOf(useStore(store), useToday())
