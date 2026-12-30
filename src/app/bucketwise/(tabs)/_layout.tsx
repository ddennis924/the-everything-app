import { router } from 'expo-router'
import { NativeTabs } from 'expo-router/native-tabs'
import { useColors } from '../../../kit/theme'

export default function Layout() {
  const c = useColors()
  return (
    <NativeTabs tintColor={c.tint} minimizeBehavior="onScrollDown">
      <NativeTabs.Trigger name="month">
        <NativeTabs.Trigger.Icon sf="calendar" md="calendar_month" />
        <NativeTabs.Trigger.Label>Month</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="plan">
        <NativeTabs.Trigger.Icon sf={{ default: 'basket', selected: 'basket.fill' }} md="shopping_basket" />
        <NativeTabs.Trigger.Label>Plan</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="income">
        <NativeTabs.Trigger.Icon sf={{ default: 'banknote', selected: 'banknote.fill' }} md="payments" />
        <NativeTabs.Trigger.Label>Income</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="accounts">
        <NativeTabs.Trigger.Icon sf={{ default: 'building.columns', selected: 'building.columns.fill' }} md="account_balance" />
        <NativeTabs.Trigger.Label>Accounts</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      {/* iOS sets this one apart as a round button of its own. It opens Ask over the page instead of leaving it. */}
      <NativeTabs.Trigger name="ask" role="search" disabled listeners={{ tabPress: () => router.push('/ask') }}>
        <NativeTabs.Trigger.Icon sf="bubble.left" md="chat_bubble" />
        <NativeTabs.Trigger.Label>Ask</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  )
}
