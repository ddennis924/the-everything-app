import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { today } from './date'

/** Today's date, kept right when the app is left open overnight. */
export function useToday(): string {
  const [day, setDay] = useState(() => today())
  useEffect(() => {
    const sub = AppState.addEventListener('change', () => setDay(today()))
    return () => sub.remove()
  }, [])
  return day
}
