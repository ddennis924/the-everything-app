import { useMemo } from 'react'
import { useToday } from '../../kit/date'
import { summarize } from './core/spending'
import { store } from './store'
import { useStore } from '../../kit/store'

export function useSpending() {
  const { transactions, budgets, settings } = useStore(store)
  const today = useToday()
  return useMemo(
    () => summarize(transactions.map((t) => ({ ...t, category: t.ownCategory ?? t.category })), budgets, settings.spendingMonths, today),
    [transactions, budgets, settings.spendingMonths, today],
  )
}
