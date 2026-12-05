-- One-time read-only AI demo reservations. Existing customer data is untouched.
create table if not exists public.demo_usage (
  demo_id uuid primary key,
  created_at timestamptz not null default now()
);
alter table public.demo_usage enable row level security;
revoke all on public.demo_usage from anon, authenticated;
