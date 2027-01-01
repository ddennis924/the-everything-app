import { useLocalSearchParams } from 'expo-router'
import { View } from 'react-native'
import { accountName } from '../../apps/bucketwise/core/accounts'
import { useSpending } from '../../apps/bucketwise/spending'
import { store } from '../../apps/bucketwise/store'
import { Transactions } from '../../apps/bucketwise/Transactions'
import { shortDay, today } from '../../kit/date'
import { SheetHeader } from '../../kit/nav'
import { useStore } from '../../kit/store'
import { canadian, dollars } from '../../kit/text'
import { Body, Screen } from '../../kit/ui'

/** One account and every payment in it. */
export default function AccountScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { accounts, items } = useStore(store)
  const { sorted, names } = useSpending()
  const account = accounts.find((a) => a.id === id)
  const item = items.find((i) => i.id === account?.itemId)
  return (
    <>
      <Screen onGlass>
        {account ? (
          <>
            <View style={{ gap: 2, paddingHorizontal: 4 }}>
              <Body bold style={{ fontSize: 28, lineHeight: 34 }}>{dollars(account.balance)}</Body>
              <Body soft>{[account.canadian !== undefined && canadian(account.canadian).replace('+', ''), account.type === 'credit' || account.type === 'loan' ? 'Owed' : null, item?.institution, item?.lastSynced && `updated ${shortDay(today(new Date(item.lastSynced)))}`].filter(Boolean).join(' · ')}</Body>
            </View>
            <Transactions title="Payments" list={sorted.filter((t) => t.accountId === id)} names={names} days from={false} />
          </>
        ) : (
          <Body soft>This account is no longer connected.</Body>
        )}
      </Screen>
      <SheetHeader title={accountName(account) || 'Account'} />
    </>
  )
}
