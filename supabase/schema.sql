-- Optional Supabase table for PAUSE AI scan summaries (never stores private message bodies by default)
create table if not exists public.pause_ai_scans (
  id uuid primary key,
  created_at timestamptz not null default now(),
  mode text not null check (mode in ('message', 'email', 'manipulation', 'url')),
  score integer not null check (score >= 0 and score <= 100),
  risk_level text not null,
  category text not null,
  privacy_preview text not null,
  report jsonb not null
);

alter table public.pause_ai_scans enable row level security;

-- Public anon policy for client-side optional sync (configure stricter auth if multi-user accounts are added)
create policy "Allow anon insert and read for pause_ai_scans"
  on public.pause_ai_scans
  for all
  using (true)
  with check (true);
