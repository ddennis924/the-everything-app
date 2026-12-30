import { readFileSync } from 'node:fs'
import type { ConfigContext, ExpoConfig } from 'expo/config'

/** `app.json` is Everything. With EXPO_PUBLIC_ONLY=bucketwise, the same code becomes that one app, under its own name and with its own updates. */
export default ({ config }: ConfigContext): ExpoConfig => {
  const only = process.env.EXPO_PUBLIC_ONLY
  if (!only) return config as ExpoConfig
  const { name, bundleIdentifier } = JSON.parse(readFileSync(`${__dirname}/src/apps/${only}/app.json`, 'utf8')) as { name: string; bundleIdentifier: string }
  return { ...config, name, slug: only, scheme: only, updates: { ...config.updates, requestHeaders: { 'expo-channel-name': only } }, ios: { ...config.ios, bundleIdentifier } }
}
