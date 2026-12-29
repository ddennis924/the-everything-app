import postgres from 'postgres'
import { rules as bucketwise } from '../apps/bucketwise/ai'
import type { Step } from '../kit/actions'
import { handle, type Db, type Saved } from './server'

// Runs as a Supabase function. `npm run server` turns it into one file.
declare const Deno: { env: { get(name: string): string | undefined }; serve(handler: (req: Request) => Promise<Response>): void }

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 3, idle_timeout: 20 })
type Json = Parameters<typeof sql.json>[0]

const db: Db = {
  async read(app) {
    const [row] = await sql<Saved[]>`select main, apart, seen::float8 as seen, zone from everything.apps where name = ${app}`
    return row ?? null
  },
  async write(app, { main, apart, seen, zone }) {
    await sql`
      insert into everything.apps (name, main, apart, seen, zone) values (${app}, ${sql.json(main as Json)}, ${sql.json((apart ?? {}) as Json)}, ${seen}, ${zone ?? null})
      on conflict (name) do update set main = excluded.main, apart = case when ${apart !== undefined} then excluded.apart else everything.apps.apart end,
        seen = excluded.seen, zone = coalesce(excluded.zone, everything.apps.zone), updated_at = now()`
  },
  async asked(app, after) {
    const rows = await sql<{ id: number; what: string; details: Step['with'] }[]>`select id::float8 as id, what, details from everything.changes where app = ${app} and id > ${after} order by id`
    return rows.map((r) => ({ id: r.id, step: { app, do: r.what, with: r.details } }))
  },
  async ask(step) {
    const [{ id }] = await sql<{ id: number }[]>`insert into everything.changes (app, what, details) values (${step.app}, ${step.do}, ${sql.json(step.with as Json)}) returning id::float8 as id`
    return id
  },
  async clear() {
    await sql`truncate everything.apps, everything.changes`
  },
}

Deno.serve(async (req) => {
  try {
    return await handle(req, db, { Bucketwise: bucketwise }, Deno.env.get('EVERYTHING_KEY'))
  } catch (e) {
    console.error(e) // The details stay in the server's own log.
    return new Response(JSON.stringify({ error: 'The server had a problem.' }), { status: 500, headers: { 'content-type': 'application/json' } })
  }
})
