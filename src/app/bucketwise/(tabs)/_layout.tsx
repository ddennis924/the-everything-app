import { usePathname } from 'expo-router'
import { NativeTabs } from 'expo-router/native-tabs'
import { useState } from 'react'
import { PlanStatus } from '../../../apps/bucketwise/PlanStatus'
import { usePlan } from '../../../apps/bucketwise/usePlan'
import { useColors } from '../../../kit/theme'

const TABS = ['plan', 'income', 'spending', 'accounts']

export default function Layout() {
  const c = useColors()
  const { started } = usePlan()
  const open = usePathname().split('/').pop()!
  const [tab, setTab] = useState(open)
  if (open !== tab && TABS.includes(open)) setTab(open) // A sheet on top keeps the tab under it.
  return (
    <NativeTabs tintColor={c.tint} minimizeBehavior="onScrollDown">
      {started && tab !== 'plan' && (
        <NativeTabs.BottomAccessory>
          <PlanStatus />
        </NativeTabs.BottomAccessory>
      )}
      <NativeTabs.Trigger name="plan">
        <NativeTabs.Trigger.Icon sf={{ default: 'basket', selected: 'basket.fill' }} md="shopping_basket" />
        <NativeTabs.Trigger.Label>Plan</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="income">
        <NativeTabs.Trigger.Icon sf={{ default: 'banknote', selected: 'banknote.fill' }} md="payments" />
        <NativeTabs.Trigger.Label>Income</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="spending">
        <NativeTabs.Trigger.Icon sf={{ default: 'cart', selected: 'cart.fill' }} md="receipt_long" />
        <NativeTabs.Trigger.Label>Spending</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="accounts">
        <NativeTabs.Trigger.Icon sf={{ default: 'building.columns', selected: 'building.columns.fill' }} md="account_balance" />
        <NativeTabs.Trigger.Label>Accounts</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  )
}
