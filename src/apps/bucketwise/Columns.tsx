import { Pressable, StyleSheet, View } from 'react-native'
import { longMonth, MONTHS } from '../../kit/date'
import { dollars, shortDollars } from '../../kit/text'
import { useColors } from '../../kit/theme'
import { Body, Card } from '../../kit/ui'

const HEIGHT = 96

/** Up to six months side by side. Tap one to open it. With `income`, each month has a second column, and spending turns dark to stand apart from it. */
export function Columns({ months, picked, today, onPick }: { months: { month: string; spent: number; income?: number }[]; picked: string; today: string; onPick: (month: string) => void }) {
  const c = useColors()
  const both = months.some((m) => m.income !== undefined)
  const most = Math.max(1, ...months.flatMap((m) => [m.spent, m.income ?? 0]))
  const column = (value: number, color: typeof c.ink) => <View style={[s.column, { height: Math.max(2, (Math.max(0, value) / most) * HEIGHT), backgroundColor: color }]} />
  return (
    <Card>
      {both && (
        <View style={s.legend}>
          {([['In', c.tint], ['Out', c.ink]] as const).map(([label, color]) => (
            <View key={label} style={s.key}>
              <View style={[s.dot, { backgroundColor: color }]} />
              <Body small soft>
                {label}
              </Body>
            </View>
          ))}
        </View>
      )}
      <View style={s.months}>
        {months.map((m) => {
          const kept = (m.income ?? 0) - m.spent
          const shown = both ? `${kept < -0.5 ? '−' : '+'}${shortDollars(Math.abs(kept))}` : shortDollars(Math.max(0, m.spent))
          return (
            <Pressable
              key={m.month}
              accessibilityRole="button"
              accessibilityState={{ selected: m.month === picked }}
              accessibilityLabel={`${longMonth(m.month, today)}: ${both ? `${dollars(m.income!)} in, ` : ''}${dollars(m.spent)} out`}
              onPress={() => onPick(m.month)}
              style={[s.month, m.month === picked && { backgroundColor: c.fill }]}
            >
              <View style={s.pair}>
                {m.income !== undefined && column(m.income, c.tint)}
                {column(m.spent, both ? c.ink : c.meter)}
              </View>
              <Body small soft={m.month !== picked} bold={m.month === picked}>
                {MONTHS[Number(m.month.slice(5)) - 1].slice(0, 3)}
              </Body>
              <Body small soft oneLine style={s.kept}>
                {shown}
              </Body>
            </Pressable>
          )
        })}
      </View>
    </Card>
  )
}

const s = StyleSheet.create({
  legend: { flexDirection: 'row', gap: 16 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 9, height: 9, borderRadius: 3 },
  months: { flexDirection: 'row', marginHorizontal: -8 },
  month: { flex: 1, alignItems: 'center', borderRadius: 14, borderCurve: 'continuous', paddingTop: 10, paddingBottom: 6 },
  pair: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: HEIGHT, marginBottom: 6 },
  column: { width: 13, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  kept: { fontSize: 12, lineHeight: 16 },
})
