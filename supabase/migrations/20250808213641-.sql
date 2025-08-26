-- Create table for OAuth state to correlate callback with user
create table if not exists public.oauth_states (
  state text primary key,
  user_id uuid not null,
  provider text not null default 'twitch',
  created_at timestamptz not null default now()
);

alter table public.oauth_states enable row level security;

-- Keep it locked down for clients; edge function with service role will manage records
create policy "Only owner can manage own oauth_states"
  on public.oauth_states
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Table to store Twitch connection tokens per user
create table if not exists public.twitch_connections (
  user_id uuid primary key,
  access_token text not null,
  refresh_token text not null,
  scope text[] not null default '{}',
  expires_at timestamptz not null,
  broadcaster_id text not null,
  login text,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.twitch_connections enable row level security;

create policy "User can view own twitch connection"
  on public.twitch_connections
  for select
  using (auth.uid() = user_id);

create policy "User can insert own twitch connection"
  on public.twitch_connections
  for insert
  with check (auth.uid() = user_id);

create policy "User can update own twitch connection"
  on public.twitch_connections
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "User can delete own twitch connection"
  on public.twitch_connections
  for delete
  using (auth.uid() = user_id);

-- Trigger to keep updated_at fresh
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger twitch_connections_updated_at
before update on public.twitch_connections
for each row execute function public.set_updated_at();

-- Helpful index for state expiry cleanups (by created_at)
create index if not exists idx_oauth_states_created_at on public.oauth_states (created_at);
