-- Kept out of the schemas Supabase opens to the internet. Only the server function reaches it.
create schema if not exists everything;
revoke all on schema everything from public;

-- A copy of each app's data, as the phone last sent it.
create table if not exists everything.apps (
  name text primary key,
  main jsonb not null,
  -- The long lists, such as payments, which change less often.
  apart jsonb not null default '{}',
  -- The last change below that the phone had already made.
  seen bigint not null default 0,
  zone text,
  updated_at timestamptz not null default now()
);

-- Changes asked for from outside the phone. The phone makes them too, by the same rules, the next time it opens.
create table if not exists everything.changes (
  id bigint generated always as identity primary key,
  app text not null,
  what text not null,
  details jsonb not null,
  made_at timestamptz not null default now()
);
create index if not exists changes_by_app on everything.changes (app, id);

alter table everything.apps enable row level security;
alter table everything.changes enable row level security;
