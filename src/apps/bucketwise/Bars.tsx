import { StyleSheet, View } from 'react-native'
import { dollars } from '../../kit/text'
import { useColors } from '../../kit/theme'
import { Body, Card } from '../../kit/ui'

/** Planned and actual, for money in and money out, all to one scale. */
export function Bars({ groups, done }: { groups: { title: string; actual: number; planned?: number }[]; /** The month is over. */ done: boolean }) {
  const c = useColors()
  const most = Math.max(1, ...groups.flatMap((g) => [g.actual, g.planned ?? 0]))
  return (
    <Card>
      {groups.map((g) => (
        <View key={g.title} style={s.group}>
          <Body bold>{g.title}</Body>
          {([[done ? 'Actual' : 'So far', g.actual, c.meter], ['Expected', g.planned, c.pale]] as const).map(([label, value, color]) => value === undefined ? null : (
            <View key={label} accessible accessibilityLabel={`${g.title}, ${label}: ${dollars(value)}`} style={s.row}>
              <Body small soft style={s.label}>
                {label}
              </Body>
              <View style={s.track}>
                <View style={[s.bar, { width: `${(Math.max(0, value) / most) * 100}%`, backgroundColor: color }]} />
              </View>
              <Body small style={s.value}>
                {dollars(value)}
              </Body>
            </View>
          ))}
        </View>
      ))}
    </Card>
  )
}

const s = StyleSheet.create({
  group: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  label: { width: 64 },
  track: { flex: 1 },
  bar: { height: 10, minWidth: 2, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  value: { minWidth: 58, textAlign: 'right', fontVariant: ['tabular-nums'] },
})
