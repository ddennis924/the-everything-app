// Packs the server and the rules it shares with the phone into the one file Supabase runs.
export default {
  input: 'src/server/index.ts',
  platform: 'neutral',
  external: ['postgres'],
  output: { file: 'supabase/functions/everything/index.ts', format: 'esm', paths: { postgres: 'npm:postgres@3.4.7' }, banner: '// Made by `npm run server`. Change src/server instead.\n// deno-lint-ignore-file\n// @ts-nocheck' },
}
