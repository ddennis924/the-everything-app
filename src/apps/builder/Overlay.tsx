import { createContext, Fragment, useContext, useEffect, useId, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { createStore, useStore, type Store } from '../../kit/store'
import { useColors } from '../../kit/theme'

/** Where a draft's pop-ups go: over the draft, and never over the chat. */
export type Layer = Store<Record<string, ReactNode>>
export const LayerContext = createContext<Layer>(createStore<Record<string, ReactNode>>({}))

/** Takes the place of React Native's `Modal` in a draft. */
export function Overlay({ visible = true, transparent, children, onShow }: { visible?: boolean; transparent?: boolean; children?: ReactNode; onShow?: (e: never) => void }) {
  const layer = useContext(LayerContext), id = useId(), c = useColors()
  // Every time the draft draws itself, because what is inside may have changed.
  useEffect(() => {
    if (visible) layer.set((l) => ({ ...l, [id]: <View style={[StyleSheet.absoluteFill, !transparent && { backgroundColor: c.page }]}>{children}</View> }))
  })
  useEffect(() => {
    if (!visible) return
    onShow?.(null as never)
    return () => layer.set(({ [id]: _, ...rest }) => rest)
  }, [visible, layer, id]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}
export const Overlays = ({ of }: { of: Layer }) => <>{Object.entries(useStore(of)).map(([id, what]) => <Fragment key={id}>{what}</Fragment>)}</>
