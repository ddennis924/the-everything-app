import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: { include: ['src/**/*.test.ts'] },
  // The logic is tested without a phone, so the native pieces it touches are swapped out.
  resolve: { alias: [{ find: /^((.*\/kit|\.)\/(storage|secrets|feel|ears|onHome)|expo-crypto)$/, replacement: '/src/kit/testing.ts' }, { find: 'react-native', replacement: '/src/kit/testing.ts' }] },
})
