// Gets Apple ready for an app that has a widget: both bundle IDs are registered and may share a folder. Run by the iPhone workflow with `ids`.
// Apple lets no key make the shared folder itself (the app group), or put the two in it. The owner does that once, at developer.apple.com.
// Its output is public, so it says nothing about the account.
import { createPrivateKey, sign } from 'node:crypto'
import { readFileSync } from 'node:fs'

const { KEY, KEY_ID, ISSUER } = process.env
const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), now = Math.floor(Date.now() / 1000)
const head = `${part({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' })}.${part({ iss: ISSUER, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' })}`
const token = `${head}.${sign('sha256', Buffer.from(head), { key: createPrivateKey(KEY), dsaEncoding: 'ieee-p1363' }).toString('base64url')}`

async function apple(path, data) {
  const r = await fetch(`https://api.appstoreconnect.apple.com/v1/${path}`, { method: data ? 'POST' : 'GET', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: data && JSON.stringify({ data }) })
  const said = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(`Apple said ${r.status} to ${data ? 'making' : 'reading'} ${path.split('?')[0]}: ${said.errors?.map((e) => e.code).join(', ')}`)
  return said.data
}

const app = JSON.parse(readFileSync('app.json', 'utf8')).expo.ios.bundleIdentifier
try {
  for (const [id, name] of [[app, 'Everything'], [`${app}.ExpoWidgetsTarget`, 'Everything widget']]) {
    let it = (await apple(`bundleIds?limit=200&filter[identifier]=${id}`)).find((b) => b.attributes.identifier === id)
    const known = Boolean(it)
    it ??= await apple('bundleIds', { type: 'bundleIds', attributes: { identifier: id, name, platform: 'IOS' } })
    const can = (await apple(`bundleIds/${it.id}/bundleIdCapabilities`)).some((c) => c.attributes.capabilityType === 'APP_GROUPS')
    if (!can) await apple('bundleIdCapabilities', { type: 'bundleIdCapabilities', attributes: { capabilityType: 'APP_GROUPS', settings: [] }, relationships: { bundleId: { data: { type: 'bundleIds', id: it.id } } } })
    console.log(`::notice::${id}: ${known ? 'was there' : 'registered now'}, app groups ${can ? 'were on' : 'turned on now'}. Its name at Apple: ${it.attributes.name}`)
    // What the app may do besides, for any app in it. `app.json` has the same list as entitlements.
    if (id !== app) continue
    const on = (await apple(`bundleIds/${it.id}/bundleIdCapabilities`)).map((c) => c.attributes.capabilityType)
    for (const type of ['HEALTHKIT', 'HOMEKIT', 'NFC_TAG_READING', 'PUSH_NOTIFICATIONS', 'USERNOTIFICATIONS_TIMESENSITIVE']) {
      if (on.includes(type)) { console.log(`::notice::${type} was on`); continue }
      // Apple may not take one of these from a key. Signing tries it again and says so if it can't.
      await apple('bundleIdCapabilities', { type: 'bundleIdCapabilities', attributes: { capabilityType: type, settings: [] }, relationships: { bundleId: { data: { type: 'bundleIds', id: it.id } } } })
        .then(() => console.log(`::notice::${type} is on now`), (e) => console.log(`::warning::${type}: ${e.message}`))
    }
  }
} catch (e) { console.log(`::error::${e.message}`); process.exitCode = 1 }
