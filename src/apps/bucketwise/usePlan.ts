import { useMemo } from 'react'
import { useStore } from '../../kit/store'
import { useToday } from '../../kit/useToday'
import { planOf } from './core/work'
import { useSpending } from './spending'
import { store } from './store'

export { headline } from './core/work'

export function usePlan() {
  const { profile, goals, accounts, settings } = useStore(store)
  const { summary } = useSpending()
  const today = useToday()
  return useMemo(() => planOf({ profile, goals, accounts, settings }, summary, today), [profile, goals, accounts, settings, summary, today])
}
