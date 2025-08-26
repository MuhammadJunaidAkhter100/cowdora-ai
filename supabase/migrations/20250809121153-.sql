-- Phase 5: Minimal analytics backend to unblock existing UI components
-- 1) Hourly sentiment aggregation table + trigger fed by chat_messages

-- Create table
CREATE TABLE IF NOT EXISTS public.analytics_sentiment_agg (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  streamer_id uuid NOT NULL,
  bucket_start timestamptz NOT NULL,
  granularity text NOT NULL DEFAULT 'hour',
  avg_sentiment numeric NOT NULL DEFAULT 0,
  msg_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT analytics_sentiment_agg_granularity_chk CHECK (granularity IN ('hour','day'))
);

-- Ensure uniqueness per bucket/granularity
CREATE UNIQUE INDEX IF NOT EXISTS idx_analytics_sentiment_uniq
  ON public.analytics_sentiment_agg(streamer_id, bucket_start, granularity);
CREATE INDEX IF NOT EXISTS idx_analytics_sentiment_query
  ON public.analytics_sentiment_agg(streamer_id, granularity, bucket_start);

-- Enable RLS
ALTER TABLE public.analytics_sentiment_agg ENABLE ROW LEVEL SECURITY;

-- RLS: Streamer can view their own analytics
DROP POLICY IF EXISTS "Streamer can view own sentiment analytics" ON public.analytics_sentiment_agg;
CREATE POLICY "Streamer can view own sentiment analytics"
ON public.analytics_sentiment_agg
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = analytics_sentiment_agg.streamer_id
      AND s.user_id = auth.uid()
  )
);

-- Trigger function to upsert hourly aggregates when a chat message with sentiment arrives
CREATE OR REPLACE FUNCTION public.upsert_sentiment_hour_agg()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_streamer uuid;
  v_bucket timestamptz;
BEGIN
  -- Only process if sentiment_score is present
  IF NEW.sentiment_score IS NULL THEN
    RETURN NEW;
  END IF;

  -- Resolve streamer from stream_id
  SELECT st.streamer_id INTO v_streamer
  FROM public.streams st
  WHERE st.id = NEW.stream_id;

  IF v_streamer IS NULL THEN
    RETURN NEW;
  END IF;

  -- Truncate to the hour
  v_bucket := date_trunc('hour', NEW.created_at);

  -- Upsert aggregate row
  INSERT INTO public.analytics_sentiment_agg (streamer_id, bucket_start, granularity, avg_sentiment, msg_count)
  VALUES (v_streamer, v_bucket, 'hour', COALESCE(NULLIF(NEW.sentiment_score, NULL), 0), 1)
  ON CONFLICT (streamer_id, bucket_start, granularity)
  DO UPDATE SET
    msg_count = public.analytics_sentiment_agg.msg_count + 1,
    avg_sentiment = ROUND(((public.analytics_sentiment_agg.avg_sentiment * public.analytics_sentiment_agg.msg_count) + NEW.sentiment_score) / (public.analytics_sentiment_agg.msg_count + 1), 6),
    updated_at = now();

  RETURN NEW;
END;
$$;

-- Create trigger on chat_messages
DROP TRIGGER IF EXISTS trg_upsert_sentiment_hour_agg ON public.chat_messages;
CREATE TRIGGER trg_upsert_sentiment_hour_agg
AFTER INSERT ON public.chat_messages
FOR EACH ROW
EXECUTE FUNCTION public.upsert_sentiment_hour_agg();


-- 2) Daily active viewers tracking + retention view

-- Base table of unique daily active viewers
CREATE TABLE IF NOT EXISTS public.analytics_daily_active_viewers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  streamer_id uuid NOT NULL,
  bucket_date date NOT NULL,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT analytics_daily_active_viewers_uniq UNIQUE(streamer_id, bucket_date, user_id)
);

CREATE INDEX IF NOT EXISTS idx_adav_streamer_date ON public.analytics_daily_active_viewers(streamer_id, bucket_date);
CREATE INDEX IF NOT EXISTS idx_adav_streamer_user_date ON public.analytics_daily_active_viewers(streamer_id, user_id, bucket_date);

-- Enable RLS
ALTER TABLE public.analytics_daily_active_viewers ENABLE ROW LEVEL SECURITY;

-- RLS: Streamer can view own DAU rows
DROP POLICY IF EXISTS "Streamer can view own DAU rows" ON public.analytics_daily_active_viewers;
CREATE POLICY "Streamer can view own DAU rows"
ON public.analytics_daily_active_viewers
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = analytics_daily_active_viewers.streamer_id
      AND s.user_id = auth.uid()
  )
);

-- Trigger function to track DAU from engagement_events
CREATE OR REPLACE FUNCTION public.track_daily_active_viewer()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_date date;
BEGIN
  IF NEW.user_id IS NULL OR NEW.streamer_id IS NULL THEN
    RETURN NEW;
  END IF;

  v_date := (NEW.created_at AT TIME ZONE 'UTC')::date;

  INSERT INTO public.analytics_daily_active_viewers(streamer_id, bucket_date, user_id)
  VALUES (NEW.streamer_id, v_date, NEW.user_id)
  ON CONFLICT (streamer_id, bucket_date, user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- Create trigger on engagement_events
DROP TRIGGER IF EXISTS trg_track_daily_active_viewer ON public.engagement_events;
CREATE TRIGGER trg_track_daily_active_viewer
AFTER INSERT ON public.engagement_events
FOR EACH ROW
EXECUTE FUNCTION public.track_daily_active_viewer();

-- View for retention metrics queried by the UI (analytics_viewer_retention)
DROP VIEW IF EXISTS public.analytics_viewer_retention;
CREATE VIEW public.analytics_viewer_retention
AS
WITH base AS (
  SELECT streamer_id, bucket_date, user_id
  FROM public.analytics_daily_active_viewers
)
SELECT
  b.streamer_id,
  b.bucket_date,
  COUNT(DISTINCT b.user_id) AS dau,
  (
    SELECT COUNT(DISTINCT b2.user_id)
    FROM base b2
    WHERE b2.streamer_id = b.streamer_id
      AND b2.bucket_date = b.bucket_date
      AND EXISTS (
        SELECT 1
        FROM base p
        WHERE p.streamer_id = b.streamer_id
          AND p.user_id = b2.user_id
          AND p.bucket_date BETWEEN b.bucket_date - INTERVAL '7 days' AND b.bucket_date - INTERVAL '1 day'
      )
  ) AS returning_7d
FROM base b
GROUP BY b.streamer_id, b.bucket_date
ORDER BY b.bucket_date;

-- Notes:
-- - The UI reads from analytics_sentiment_agg and analytics_viewer_retention.
-- - All writes are performed by SECURITY DEFINER trigger functions.
-- - RLS policies restrict SELECT to the owning streamer via streamers.user_id.
