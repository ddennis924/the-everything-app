import { router } from 'expo-router'
import { NO_CANADA, banks, connect, disconnect, openSignIn, refresh } from '../../../../apps/bucketwise/banks'
import { accountName } from '../../../../apps/bucketwise/core/accounts'
import { connectedTwice } from '../../../../apps/bucketwise/core/sort'
import { isBucket, savedFor } from '../../../../apps/bucketwise/core/plan'
import type { Account } from '../../../../apps/bucketwise/core/types'
import { emptyData, setPending, store } from '../../../../apps/bucketwise/store'
import { copied } from '../../../../kit/app'
import { confirm } from '../../../../kit/confirm'
import { shortDay, today } from '../../../../kit/date'
import { TabBar } from '../../../../kit/nav'
import { canadian, dollars } from '../../../../kit/text'
import { ActionRow, Body, Notice, Row, Screen, Section } from '../../../../kit/ui'
import { useStore } from '../../../../kit/store'

export default function AccountsScreen() {
  const { items, accounts, goals, pending, example } = useStore(store)
  const hasCopy = useStore(copied)
  const { keys, busy, message } = useStore(banks)
  const describe = (a: Account) => {
    if (a.type === 'credit' || a.type === 'loan') return 'Owed'
    const mine = goals.filter((g) => g.accountId === a.id)
    if (mine.some(isBucket)) return `Only for ${mine.map((g) => g.name).join(', ')}, not in your net savings`
    if (!mine.length) return 'Not assigned to a goal'
    const free = a.balance - mine.reduce((sum, g) => sum + savedFor(g, accounts), 0)
    return `${mine.map((g) => `${g.name} ${dollars(savedFor(g, accounts))}`).join(', ')}${free > 0.5 ? `. ${dollars(free)} not assigned` : ''}`
  }

  const updated = items
    .map((i) => i.lastSynced)
    .filter(Boolean)
    .sort()[0]
  const canConnect = Boolean(keys) && !pending && !example
  const connectBank = () => void connect('bank')
  const connectInvestments = () => void connect('investment')

  return (
    <>
      <Screen onRefresh={canConnect && items.length > 0 ? refresh : undefined}>
        {message !== '' && <Notice warning>{message}</Notice>}
        {example ? (
          <Notice action="Start with mine" onPress={() => store.set(emptyData)}>
            These accounts are made up.
          </Notice>
        ) : !keys ? (
          <Section footer="Bucketwise connects to your banks through your own Plaid account. You can also type in your spending and savings instead.">
            <ActionRow label="Add your Plaid keys" onPress={() => router.push('/bucketwise/keys')} />
          </Section>
        ) : pending ? (
          <Section title="Finish signing in" footer={`Your accounts appear here by themselves once you finish on Plaid's page.${pending.noCanada ? ` ${NO_CANADA}` : ''}`}>
            <ActionRow label="Open Plaid's page" onPress={() => openSignIn(pending.url)} />
            <ActionRow label="Cancel" danger onPress={() => store.set(setPending(null))} />
          </Section>
        ) : items.length > 0 ? null : (
          <Section footer={keys.env === 'sandbox' ? 'Plaid is in test mode, so only pretend banks work. Sign in with user_good and pass_good.' : undefined}>
            <ActionRow label="Connect a bank or card" busy={busy} onPress={connectBank} />
            <ActionRow label="Connect retirement or investments" disabled={busy} onPress={connectInvestments} />
          </Section>
        )}

        {connectedTwice(accounts).map((a) => (
          <Notice key={a.id} warning>{`${accountName(a)} looks connected twice, so everything in it counts twice. Disconnect one of them.`}</Notice>
        ))}
        {items.map((item) => (
          <Section key={item.id} title={item.institution} footer={!item.lastSynced && !item.error ? 'Plaid is gathering your transactions. This can take a few minutes.' : undefined}>
            {item.error && <Row label={item.error === 'ITEM_LOGIN_REQUIRED' ? 'Your bank wants you to sign in again.' : item.error} />}
            {item.error === 'ITEM_LOGIN_REQUIRED' && <ActionRow label="Sign in again" disabled={busy} onPress={() => void connect(item.kind, item)} />}
            {accounts
              .filter((a) => a.itemId === item.id)
              .map((a) => (
                <Row key={a.id} label={accountName(a)} hint={[a.canadian !== undefined && canadian(a.canadian).replace('+', ''), describe(a)].filter(Boolean).join('. ')} value={dollars(a.balance)} onPress={() => router.push({ pathname: '/bucketwise/account', params: { id: a.id } })} />
              ))}
            <ActionRow
              danger
              disabled={busy}
              label="Disconnect"
              onPress={() => confirm(`Disconnect ${item.institution}?`, 'Its accounts and transactions leave Bucketwise.', 'Disconnect', () => void disconnect(item))}
            />
          </Section>
        ))}

        {canConnect && updated && <Body small soft style={{ paddingHorizontal: 4 }}>{`Updated ${shortDay(today(new Date(updated)))}. Pull down to check for new transactions.`}</Body>}

        {!example && (
          <Section footer={items.length > 0 ? 'To erase everything, disconnect your banks first.' : `Everything is stored on this iPhone${hasCopy ? ', with a copy on your own server' : ''}. Your Plaid keys and bank connections are in its Keychain.`}>
            {keys && <Row label="Plaid keys" value={keys.env === 'sandbox' ? 'Test' : 'Real accounts'} onPress={() => router.push('/bucketwise/keys')} />}
            <ActionRow
              danger
              disabled={items.length > 0}
              label="Erase Bucketwise data"
              onPress={() => confirm('Erase everything?', 'Your income, spending and goals will be deleted.', 'Erase', () => store.set(emptyData))}
            />
          </Section>
        )}
      </Screen>
      <TabBar
        right={
          canConnect
            ? [
                {
                  icon: 'plus',
                  label: 'Connect an account',
                  disabled: busy,
                  menu: [
                    { icon: 'building.columns', label: 'Bank or card', onPress: connectBank },
                    { icon: 'chart.line.uptrend.xyaxis', label: 'Retirement or investments', onPress: connectInvestments },
                  ],
                },
              ]
            : undefined
        }
      />
    </>
  )
}
