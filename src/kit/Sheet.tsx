import { HeaderHeightContext } from 'expo-router/react-navigation'
import { createContext, useContext, type ComponentType, type ReactNode } from 'react'
import { Modal, StyleSheet, View, type ModalProps } from 'react-native'
import { useColors, useDark, useHexColors } from './theme'
import { Body, GlassTile, Glyph, Screen } from './ui'

/** What a sheet slides up in. The builder has one that stays over the app and leaves the chat free. */
export const Popup = createContext<ComponentType<ModalProps>>(Modal)

/** A page that slides up over an app whose pages are all in one `Page.tsx`. Swiping it down closes it without saving. */
export function Sheet({ title, onClose, onSave, children }: { title: string; onClose: () => void; /** Leave it out for a close button alone. */ onSave?: () => void; children: ReactNode }) {
  const c = useColors(), hex = useHexColors(), Up = useContext(Popup), deep = useDark() ? hex.high : hex.tint
  return (
    <Up visible animationType="slide" presentationStyle="pageSheet" allowSwipeDismissal onRequestClose={onClose}>
      {/* This page has no bar of iOS's own to leave room for. */}
      <HeaderHeightContext.Provider value={0}>
        <View style={[s.top, { backgroundColor: c.page }]}>
          <GlassTile label={onSave ? 'Cancel' : 'Close'} onPress={onClose} style={s.button}>
            <Glyph name="xmark" size={18} color={c.ink} />
          </GlassTile>
          <Body bold oneLine style={s.title}>{title}</Body>
          {onSave ? (
            <GlassTile label="Save" onPress={onSave} style={[s.button, { backgroundColor: deep }]}>
              <Glyph name="checkmark" size={18} color="#ffffff" />
            </GlassTile>
          ) : <View style={s.button} />}
        </View>
        <Screen>{children}</Screen>
      </HeaderHeightContext.Provider>
    </Up>
  )
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 4 },
  title: { flex: 1, textAlign: 'center' },
  button: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center' },
})
