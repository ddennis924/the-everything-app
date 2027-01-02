import { useEffect, useState } from 'react'
import { AppState } from 'react-native'

/** The time, kept right to the minute. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setTimeout(() => setNow(new Date()), 60_050 - (Date.now() % 60_000))
    return () => clearTimeout(timer)
  }, [now])
  useEffect(() => {
    const sub = AppState.addEventListener('change', (to) => { if (to === 'active') setNow(new Date()) })
    return () => sub.remove()
  }, [])
  return now
}
