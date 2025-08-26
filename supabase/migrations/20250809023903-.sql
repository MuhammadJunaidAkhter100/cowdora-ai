-- Phase 5a: Historical aggregates (hourly/daily sentiment + retention) and cron scheduling

-- 0) Ensure required extensions for scheduling
create extension if not exists pg_cron with schema extensions;
-- pg_net not required for SQL-only cron jobs here

-- 1) Sentiment aggregates table
create table if not exists public.analytics_sentiment_agg (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  streamer_id uuid not null,
  stream_id uuid null,
  granularity text not null check (granularity in ('hour','day')),
  bucket_start timestamptz not null,
  avg_sentiment numeric not null default 0,
  msg_count int not null default 0,
  positive_count int not null default 0,
  negative_count int not null default 0
);

-- Uniqueness per streamer/stream/time bucket/granularity (treat NULL stream_id as distinct)
create unique index if not exists uniq_sentiment_agg on public.analytics_sentiment_agg(
  streamer_id, granularity, bucket_start, coalesce(stream_id, '00000000-0000-0000-0000-000000000000'::uuid)
);

-- Indexes to speed queries
create index if not exists idx_sentiment_agg_streamer_bucket on public.analytics_sentiment_agg(streamer_id, bucket_start);
create index if not exists idx_sentiment_agg_stream on public.analytics_sentiment_agg(stream_id, bucket_start);

-- RLS
alter table public.analytics_sentiment_agg enable row level security;
create policy if not exists "Streamer can view own sentiment aggs"
  on public.analytics_sentiment_agg
  for select
  using (exists (select 1 from public.streamers s where s.id = analytics_sentiment_agg.streamer_id and s.user_id = auth.uid()));

-- timestamps trigger
create trigger set_ts_sentiment_agg
before update on public.analytics_sentiment_agg
for each row execute function public.update_updated_at_column();

-- 2) Viewer retention table (daily)
create table if not exists public.analytics_viewer_retention (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  streamer_id uuid not null,
  bucket_date date not null,
  dau int not null default 0,
  returning_7d int not null default 0
);

create unique index if not exists uniq_retention_daily on public.analytics_viewer_retention(streamer_id, bucket_date);
create index if not exists idx_retention_streamer_date on public.analytics_viewer_retention(streamer_id, bucket_date);

alter table public.analytics_viewer_retention enable row level security;
create policy if not exists "Streamer can view own retention"
  on public.analytics_viewer_retention
  for select
  using (exists (select 1 from public.streamers s where s.id = analytics_viewer_retention.streamer_id and s.user_id = auth.uid()));

create trigger set_ts_retention
before update on public.analytics_viewer_retention
for each row execute function public.update_updated_at_column();

-- 3) Functions to refresh aggregates
create or replace function public.refresh_hourly_sentiment()
returns void
language plpgsql
security definer
set search_path = 'public'
as $$
begin
  -- Aggregate last 6 hours to be safe for late arrivals
  insert into public.analytics_sentiment_agg as tgt (
    streamer_id, stream_id, granularity, bucket_start,
    avg_sentiment, msg_count, positive_count, negative_count
  )
  select
    st.streamer_id,
    cm.stream_id,
    'hour'::text as granularity,
    date_trunc('hour', cm.created_at) as bucket_start,
    avg(coalesce(cm.sentiment_score, 0.5)) as avg_sentiment,
    count(*) as msg_count,
    count(*) filter (
      where coalesce(cm.sentiment_label, case when cm.sentiment_score is null then null when cm.sentiment_score >= 0.6 then 'positive' when cm.sentiment_score <= 0.4 then 'negative' else 'neutral' end) = 'positive'
    ) as positive_count,
    count(*) filter (
      where coalesce(cm.sentiment_label, case when cm.sentiment_score is null then null when cm.sentiment_score <= 0.4 then 'negative' when cm.sentiment_score >= 0.6 then 'positive' else 'neutral' end) = 'negative'
    ) as negative_count
  from public.chat_messages cm
  join public.streams st on st.id = cm.stream_id
  where cm.created_at >= now() - interval '6 hours'
  group by st.streamer_id, cm.stream_id, date_trunc('hour', cm.created_at)
  on conflict on constraint -- emulate unique via index with where clause using same coalesce expression
  -- fallback to DO NOTHING and then upsert via explicit update for portability
  nothing do nothing;
  
  -- Upsert logic using loop to handle the expression index uniqueness
  -- Update existing rows with fresh values
  update public.analytics_sentiment_agg tgt
  set avg_sentiment = src.avg_sentiment,
      msg_count = src.msg_count,
      positive_count = src.positive_count,
      negative_count = src.negative_count,
      updated_at = now()
  from (
    select
      st.streamer_id,
      cm.stream_id,
      'hour'::text as granularity,
      date_trunc('hour', cm.created_at) as bucket_start,
      avg(coalesce(cm.sentiment_score, 0.5)) as avg_sentiment,
      count(*) as msg_count,
      count(*) filter (
        where coalesce(cm.sentiment_label, case when cm.sentiment_score is null then null when cm.sentiment_score >= 0.6 then 'positive' when cm.sentiment_score <= 0.4 then 'negative' else 'neutral' end) = 'positive'
      ) as positive_count,
      count(*) filter (
        where coalesce(cm.sentiment_label, case when cm.sentiment_score is null then null when cm.sentiment_score <= 0.4 then 'negative' when cm.sentiment_score >= 0.6 then 'positive' else 'neutral' end) = 'negative'
      ) as negative_count
    from public.chat_messages cm
    join public.streams st on st.id = cm.stream_id
    where cm.created_at >= now() - interval '6 hours'
    group by st.streamer_id, cm.stream_id, date_trunc('hour', cm.created_at)
  ) src
  where tgt.streamer_id = src.streamer_id
    and tgt.granularity = src.granularity
    and tgt.bucket_start = src.bucket_start
    and coalesce(tgt.stream_id, '00000000-0000-0000-0000-000000000000'::uuid) = coalesce(src.stream_id, '00000000-0000-0000-0000-000000000000'::uuid);

  -- Insert missing rows not present already
  insert into public.analytics_sentiment_agg (
    streamer_id, stream_id, granularity, bucket_start,
    avg_sentiment, msg_count, positive_count, negative_count
  )
  select src.* from (
    select
      st.streamer_id,
      cm.stream_id,
      'hour'::text as granularity,
      date_trunc('hour', cm.created_at) as bucket_start,
      avg(coalesce(cm.sentiment_score, 0.5)) as avg_sentiment,
      count(*) as msg_count,
      count(*) filter (
        where coalesce(cm.sentiment_label, case when cm.sentiment_score is null then null when cm.sentiment_score >= 0.6 then 'positive' when cm.sentiment_score <= 0.4 then 'negative' else 'neutral' end) = 'positive'
      ) as positive_count,
      count(*) filter (
        where coalesce(cm.sentiment_label, case when cm.sentiment_score is null then null when cm.sentiment_score <= 0.4 then 'negative' when cm.sentiment_score >= 0.6 then 'positive' else 'neutral' end) = 'negative'
      ) as negative_count
    from public.chat_messages cm
    join public.streams st on st.id = cm.stream_id
    where cm.created_at >= now() - interval '6 hours'
    group by st.streamer_id, cm.stream_id, date_trunc('hour', cm.created_at)
  ) src
  where not exists (
    select 1 from public.analytics_sentiment_agg tgt
    where tgt.streamer_id = src.streamer_id
      and tgt.granularity = src.granularity
      and tgt.bucket_start = src.bucket_start
      and coalesce(tgt.stream_id, '00000000-0000-0000-0000-000000000000'::uuid) = coalesce(src.stream_id, '00000000-0000-0000-0000-000000000000'::uuid)
  );
end;
$$;

create or replace function public.refresh_daily_sentiment()
returns void
language plpgsql
security definer
set search_path = 'public'
as $$
begin
  -- Rollup from hourly to daily for last 14 days
  insert into public.analytics_sentiment_agg as tgt (
    streamer_id, stream_id, granularity, bucket_start,
    avg_sentiment, msg_count, positive_count, negative_count
  )
  select
    streamer_id,
    stream_id,
    'day'::text,
    date_trunc('day', bucket_start) as day_bucket,
    case when sum(msg_count) > 0 then sum(avg_sentiment * msg_count) / sum(msg_count) else 0 end as weighted_avg_sentiment,
    sum(msg_count) as msg_count,
    sum(positive_count) as positive_count,
    sum(negative_count) as negative_count
  from public.analytics_sentiment_agg
  where granularity = 'hour'
    and bucket_start >= now() - interval '14 days'
  group by streamer_id, stream_id, date_trunc('day', bucket_start)
  on conflict do nothing;

  -- Upsert/update daily rows with the latest rollup
  with src as (
    select
      streamer_id,
      stream_id,
      'day'::text as granularity,
      date_trunc('day', bucket_start) as bucket_start,
      case when sum(msg_count) > 0 then sum(avg_sentiment * msg_count) / sum(msg_count) else 0 end as avg_sentiment,
      sum(msg_count) as msg_count,
      sum(positive_count) as positive_count,
      sum(negative_count) as negative_count
    from public.analytics_sentiment_agg
    where granularity = 'hour'
      and bucket_start >= now() - interval '14 days'
    group by streamer_id, stream_id, date_trunc('day', bucket_start)
  )
  update public.analytics_sentiment_agg tgt
  set avg_sentiment = src.avg_sentiment,
      msg_count = src.msg_count,
      positive_count = src.positive_count,
      negative_count = src.negative_count,
      updated_at = now()
  from src
  where tgt.streamer_id = src.streamer_id
    and tgt.granularity = 'day'
    and tgt.bucket_start = src.bucket_start
    and coalesce(tgt.stream_id, '00000000-0000-0000-0000-000000000000'::uuid) = coalesce(src.stream_id, '00000000-0000-0000-0000-000000000000'::uuid);
end;
$$;

create or replace function public.refresh_daily_retention()
returns void
language plpgsql
security definer
set search_path = 'public'
as $$
begin
  -- Compute for last 14 days using engagement_events watch_minute as activity signal
  with days as (
    select generate_series((current_date - interval '14 days')::date, current_date, interval '1 day')::date as d
  ),
  daily as (
    select
      e.streamer_id,
      (date_trunc('day', e.created_at))::date as bucket_date,
      count(distinct e.user_id) as dau
    from public.engagement_events e
    where e.type = 'watch_minute'
      and e.created_at >= (current_date - interval '14 days')
    group by 1,2
  ),
  returning as (
    select
      e.streamer_id,
      (date_trunc('day', e.created_at))::date as bucket_date,
      count(distinct e.user_id) filter (
        where exists (
          select 1 from public.engagement_events e2
          where e2.streamer_id = e.streamer_id
            and e2.user_id = e.user_id
            and e2.type = 'watch_minute'
            and e2.created_at >= (date_trunc('day', e.created_at) - interval '7 days')
            and e2.created_at < date_trunc('day', e.created_at)
        )
      ) as returning_7d
    from public.engagement_events e
    where e.type = 'watch_minute'
      and e.created_at >= (current_date - interval '14 days')
    group by 1,2
  )
  insert into public.analytics_viewer_retention as tgt (streamer_id, bucket_date, dau, returning_7d)
  select coalesce(daily.streamer_id, returning.streamer_id) as streamer_id,
         coalesce(daily.bucket_date, returning.bucket_date) as bucket_date,
         coalesce(daily.dau, 0) as dau,
         coalesce(returning.returning_7d, 0) as returning_7d
  from daily
  full outer join returning
    on daily.streamer_id = returning.streamer_id and daily.bucket_date = returning.bucket_date
  on conflict (streamer_id, bucket_date) do update set
    dau = excluded.dau,
    returning_7d = excluded.returning_7d,
    updated_at = now();
end;
$$;

-- 4) Schedule cron jobs
select cron.schedule(
  'refresh-hourly-sentiment',
  '*/5 * * * *', -- every 5 minutes
  $$select public.refresh_hourly_sentiment();$$
);

select cron.schedule(
  'refresh-daily-sentiment',
  '5 2 * * *', -- 02:05 every day
  $$select public.refresh_daily_sentiment();$$
);

select cron.schedule(
  'refresh-daily-retention',
  '10 2 * * *', -- 02:10 every day
  $$select public.refresh_daily_retention();$$
);
