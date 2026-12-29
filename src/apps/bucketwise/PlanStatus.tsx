import { router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'
import { dollars } from '../../kit/text'
import { useColors } from '../../kit/theme'
import { Body, Glyph } from '../../kit/ui'
import { headline, usePlan } from './usePlan'

/** Sits on the glass above the tab bar, so you see what each change does to your plan. */
export function PlanStatus() {
  const c = useColors()
  const { good, amount, short } = headline(usePlan().plan)
  return (
    <Pressable accessibilityRole="button" accessibilityHint="Opens your plan" onPress={() => router.navigate('/bucketwise/plan')} style={s.row}>
      <Glyph name={good ? 'checkmark.circle.fill' : 'exclamationmark.circle.fill'} size={20} color={good ? c.good : c.bad} />
      <View style={s.grow}>
        <Body small bold oneLine>
          {dollars(amount) + short}
        </Body>
      </View>
    </Pressable>
  )
}

const s = StyleSheet.create({ row: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 }, grow: { flex: 1 } })
