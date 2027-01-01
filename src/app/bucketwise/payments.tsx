import { Stack } from 'expo-router'
import { HeaderHeightContext } from 'expo-router/react-navigation'
import { useContext, useMemo, useRef, useState } from 'react'
import { SectionList, StyleSheet, View } from 'react-native'
import { byDay, findPayments, type Day } from '../../apps/bucketwise/core/list'
import { useSpending } from '../../apps/bucketwise/spending'
import type { Sorted } from '../../apps/bucketwise/core/sort'
import { DayLine, Payment, usePlaces } from '../../apps/bucketwise/Transactions'
import { plural } from '../../kit/text'
import { useColors } from '../../kit/theme'
import { Body } from '../../kit/ui'

/** Every payment from every account in one list, newest first, with a search over all of it. */
export default function PaymentsScreen() {
  const { sorted, names } = useSpending()
  const places = usePlaces(names), c = useColors()
  const [typed, setTyped] = useState(''), page = useRef<SectionList<Sorted, { key: string; day: Day }>>(null)
  // A page rests below its bar.
  const top = -(useContext(HeaderHeightContext) ?? 0)
  // What you find starts at the top, wherever you were in the long list.
  const search = (text: string) => {
    setTyped(text)
    page.current?.getScrollResponder()?.scrollTo({ y: top, animated: false })
  }
  const found = useMemo(() => findPayments(sorted, typed, (t) => `${places.account(t)} ${places.place(t)}`), [sorted, typed, places])
  const days = useMemo(() => byDay(found).map((day) => ({ key: day.date, day, data: day.list })), [found])
  return (
    <>
      {/* The list comes first, with no view around it, so iOS connects the bars to it. It draws only what is near the screen. */}
      <SectionList
        ref={page}
        sections={days}
        keyExtractor={(t) => t.id}
        style={{ backgroundColor: c.page }}
        contentContainerStyle={s.page}
        contentInsetAdjustmentBehavior="automatic"
        scrollToOverflowEnabled
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled={false}
        initialNumToRender={14}
        ListHeaderComponent={<Body small soft style={s.count}>{typed.trim() ? `${plural(found.length, 'payment')} found` : `${plural(found.length, 'payment')} from all your accounts`}</Body>}
        renderSectionHeader={({ section }) => <DayLine day={section.day} />}
        renderItem={({ item, index, section }) => (
          <View style={[s.card, { backgroundColor: c.card }, index === 0 && s.top, index === section.day.list.length - 1 && s.bottom]}>
            {index > 0 && <View style={[s.line, { backgroundColor: c.line }]} />}
            <Payment t={item} places={places} />
          </View>
        )}
      />
      <Stack.Screen options={{ title: 'All payments', headerBackButtonDisplayMode: 'minimal' }} />
      {/* The title bar stays while you search. Without it, iOS slides the list up behind the clock. */}
      <Stack.SearchBar placeholder="Search payments" autoCapitalize="none" hideWhenScrolling={false} hideNavigationBar={false} onChangeText={(e) => search(e.nativeEvent.text)} onCancelButtonPress={() => search('')} />
    </>
  )
}

const s = StyleSheet.create({
  page: { paddingHorizontal: 16, paddingBottom: 48 },
  count: { paddingHorizontal: 4, paddingTop: 12 },
  card: { overflow: 'hidden', borderCurve: 'continuous' },
  top: { borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  bottom: { borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  line: { height: StyleSheet.hairlineWidth, marginHorizontal: 16 },
})
