import { Component, useCallback, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { Text } from 'react-native'
import { offered, offering } from './offering'
import { createStore, useStore } from './store'
import { useDark } from './theme'

// Uses what another app offers, by that app's folder and a name, such as `plants/thirsty`. Without that app, such as when this one
// is installed on its own, you see what you put in its place. So an app still never needs another one.

const TELL = Boolean(process.env.EXPO_PUBLIC_TEST_CLAUDE)
const Why = ({ it }: { it: string }) => <Text>{it}</Text>

/** A mistake in another app's piece takes away that piece, and not the page around it. */
class Net extends Component<{ instead: ReactNode; children: ReactNode }, { failed: boolean; why?: string }> {
  state: { failed: boolean; why?: string } = { failed: false }
  static getDerivedStateFromError(e: unknown) { return { failed: true, why: String(e) } }
  componentDidCatch(e: unknown) { console.warn(e) }
  render() { return this.state.failed ? (TELL ? <Why it={`draw: ${this.state.why}`} /> : this.props.instead) : this.props.children }
}

/** Shows a piece of another app. It fills the width of what it is in and is as tall as it needs. `children` is what you see when it isn't there. */
export function Piece({ of, done, dark, children = null }: { of: string; /** You are finished in it. */ done?: (what?: string) => void; /** It sits on something dark. As the iPhone is, unless you say so. */ dark?: boolean; children?: ReactNode }) {
  const all = useStore(offering), night = useDark(), last = useRef(done)
  useEffect(() => { last.current = done })
  const tell = useCallback((what?: string) => last.current?.(what), [])
  const offer = offered(all, of)?.offer, Shown = useMemo(() => {
    try { return offer && 'show' in offer ? offer.show() : !TELL ? null : () => <Why it={`none: ${Object.keys(all).join()} ${typeof offer}`} /> } catch (e) { if (!TELL) return null; return () => <Why it={`load: ${String(e)}`} /> }
  }, [offer])
  return Shown ? <Net key={of} instead={children}><Shown done={tell} dark={dark ?? night} /></Net> : <>{children}</>
}

const NOTHING = createStore<unknown>(null)
/** Reads what another app gives, and follows it. A copy, so nothing you do to it reaches that app. Null when it isn't there. */
export function useGiven<T = unknown>(of: string): T | null {
  const found = offered(useStore(offering), of), give = found && 'give' in found.offer ? found.offer.give : null
  const data = useStore(give ? found!.store : NOTHING)
  const text = useMemo(() => {
    try { return give ? JSON.stringify(give(data)) ?? null : null } catch (e) { console.warn(e); return null }
  }, [give, data])
  return useMemo(() => (text === null ? null : JSON.parse(text) as T), [text])
}
