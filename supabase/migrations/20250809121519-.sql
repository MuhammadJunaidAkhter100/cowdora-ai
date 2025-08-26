-- Phase 5 (continued): stream summaries, cohorts, and reports setup

-- 1) Stream summaries
CREATE TABLE IF NOT EXISTS public.analytics_stream_summaries (
  stream_id uuid PRIMARY KEY,
  streamer_id uuid NOT NULL,
  messages_count integer NOT NULL DEFAULT 0,
  events_count integer NOT NULL DEFAULT 0,
  points_total integer NOT NULL DEFAULT 0,
  started_at timestamptz NOT NULL,
  ended_at timestamptz,
  duration_seconds integer NOT NULL DEFAULT 0,
  last_event_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_stream_summaries_streamer ON public.analytics_stream_summaries(streamer_id);

ALTER TABLE public.analytics_stream_summaries ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Streamer can view own stream summaries" ON public.analytics_stream_summaries;
CREATE POLICY "Streamer can view own stream summaries" ON public.analytics_stream_summaries
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = analytics_stream_summaries.streamer_id
      AND s.user_id = auth.uid()
  )
);

-- Function: upsert summary on chat message
CREATE OR REPLACE FUNCTION public.upsert_stream_summary_on_chat()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_streamer uuid; v_started timestamptz; v_ended timestamptz; v_duration int;
BEGIN
  SELECT st.streamer_id, st.started_at, st.ended_at INTO v_streamer, v_started, v_ended FROM public.streams st WHERE st.id = NEW.stream_id;
  IF v_streamer IS NULL THEN RETURN NEW; END IF;
  v_duration := COALESCE(EXTRACT(EPOCH FROM (COALESCE(v_ended, now()) - v_started))::int, 0);
  INSERT INTO public.analytics_stream_summaries(stream_id, streamer_id, messages_count, events_count, points_total, started_at, ended_at, duration_seconds, last_event_at)
  VALUES(NEW.stream_id, v_streamer, 1, 0, 0, v_started, v_ended, v_duration, NEW.created_at)
  ON CONFLICT (stream_id) DO UPDATE SET
    messages_count = analytics_stream_summaries.messages_count + 1,
    ended_at = v_ended,
    duration_seconds = v_duration,
    updated_at = now();
  RETURN NEW;
END;$$;

DROP TRIGGER IF EXISTS trg_upsert_stream_summary_on_chat ON public.chat_messages;
CREATE TRIGGER trg_upsert_stream_summary_on_chat
AFTER INSERT ON public.chat_messages
FOR EACH ROW EXECUTE FUNCTION public.upsert_stream_summary_on_chat();

-- Function: upsert summary on engagement event
CREATE OR REPLACE FUNCTION public.upsert_stream_summary_on_engagement()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_streamer uuid; v_started timestamptz; v_ended timestamptz; v_duration int;
BEGIN
  IF NEW.stream_id IS NULL THEN RETURN NEW; END IF;
  SELECT st.streamer_id, st.started_at, st.ended_at INTO v_streamer, v_started, v_ended FROM public.streams st WHERE st.id = NEW.stream_id;
  IF v_streamer IS NULL THEN RETURN NEW; END IF;
  v_duration := COALESCE(EXTRACT(EPOCH FROM (COALESCE(v_ended, now()) - v_started))::int, 0);
  INSERT INTO public.analytics_stream_summaries(stream_id, streamer_id, messages_count, events_count, points_total, started_at, ended_at, duration_seconds, last_event_at)
  VALUES(NEW.stream_id, v_streamer, 0, 1, COALESCE(NEW.points_awarded,0), v_started, v_ended, v_duration, NEW.created_at)
  ON CONFLICT (stream_id) DO UPDATE SET
    events_count = analytics_stream_summaries.events_count + 1,
    points_total = analytics_stream_summaries.points_total + COALESCE(NEW.points_awarded,0),
    last_event_at = GREATEST(COALESCE(analytics_stream_summaries.last_event_at, NEW.created_at), NEW.created_at),
    ended_at = v_ended,
    duration_seconds = v_duration,
    updated_at = now();
  RETURN NEW;
END;$$;

DROP TRIGGER IF EXISTS trg_upsert_stream_summary_on_engagement ON public.engagement_events;
CREATE TRIGGER trg_upsert_stream_summary_on_engagement
AFTER INSERT ON public.engagement_events
FOR EACH ROW EXECUTE FUNCTION public.upsert_stream_summary_on_engagement();

-- View: stream comparisons (delta vs previous stream for a streamer)
DROP VIEW IF EXISTS public.analytics_stream_comparisons;
CREATE VIEW public.analytics_stream_comparisons AS
WITH s AS (
  SELECT id AS stream_id, streamer_id, started_at FROM public.streams
), ranked AS (
  SELECT s.*, ROW_NUMBER() OVER (PARTITION BY streamer_id ORDER BY started_at) AS rn
  FROM s
), joined AS (
  SELECT r.streamer_id, r.stream_id, r.started_at, r.rn,
         lag(r.stream_id) OVER (PARTITION BY r.streamer_id ORDER BY r.started_at) AS prev_stream_id
  FROM ranked r
)
SELECT j.streamer_id, j.stream_id, j.prev_stream_id,
       ss.messages_count,
       ss.points_total,
       ss.events_count,
       ss.duration_seconds,
       (ss.messages_count - lag(ss.messages_count) OVER (PARTITION BY j.streamer_id ORDER BY j.started_at)) AS messages_delta,
       (ss.points_total - lag(ss.points_total) OVER (PARTITION BY j.streamer_id ORDER BY j.started_at)) AS points_delta,
       (ss.events_count - lag(ss.events_count) OVER (PARTITION BY j.streamer_id ORDER BY j.started_at)) AS events_delta,
       (ss.duration_seconds - lag(ss.duration_seconds) OVER (PARTITION BY j.streamer_id ORDER BY j.started_at)) AS duration_delta
FROM joined j
LEFT JOIN public.analytics_stream_summaries ss ON ss.stream_id = j.stream_id;

-- 2) Viewer first-seen + weekly cohorts
CREATE TABLE IF NOT EXISTS public.analytics_viewer_first_seen (
  streamer_id uuid NOT NULL,
  user_id uuid NOT NULL,
  first_seen date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (streamer_id, user_id)
);

ALTER TABLE public.analytics_viewer_first_seen ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Streamer can view own first-seen" ON public.analytics_viewer_first_seen;
CREATE POLICY "Streamer can view own first-seen" ON public.analytics_viewer_first_seen
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = analytics_viewer_first_seen.streamer_id
      AND s.user_id = auth.uid()
  )
);

-- Trigger to upsert first-seen when a DAU row arrives
CREATE OR REPLACE FUNCTION public.upsert_first_seen_from_dau()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.analytics_viewer_first_seen(streamer_id, user_id, first_seen)
  VALUES (NEW.streamer_id, NEW.user_id, NEW.bucket_date)
  ON CONFLICT (streamer_id, user_id) DO NOTHING;
  RETURN NEW;
END;$$;

DROP TRIGGER IF EXISTS trg_upsert_first_seen_from_dau ON public.analytics_daily_active_viewers;
CREATE TRIGGER trg_upsert_first_seen_from_dau
AFTER INSERT ON public.analytics_daily_active_viewers
FOR EACH ROW EXECUTE FUNCTION public.upsert_first_seen_from_dau();

-- Cohorts view (weekly, size and retained_1w)
DROP VIEW IF EXISTS public.analytics_cohorts_weekly;
CREATE VIEW public.analytics_cohorts_weekly AS
WITH base AS (
  SELECT streamer_id, user_id, date_trunc('week', first_seen)::date AS cohort_week, first_seen
  FROM public.analytics_viewer_first_seen
)
SELECT
  b.streamer_id,
  b.cohort_week,
  COUNT(*) AS size,
  COUNT(*) FILTER (
    WHERE EXISTS (
      SELECT 1 FROM public.analytics_daily_active_viewers v
      WHERE v.streamer_id = b.streamer_id
        AND v.user_id = b.user_id
        AND v.bucket_date BETWEEN b.first_seen + INTERVAL '1 day' AND b.first_seen + INTERVAL '7 days'
    )
  ) AS retained_1w
FROM base b
GROUP BY b.streamer_id, b.cohort_week
ORDER BY b.cohort_week;

-- 3) Reports bucket and insights_reports table
-- Create storage bucket if missing
INSERT INTO storage.buckets (id, name, public)
VALUES ('reports', 'reports', false)
ON CONFLICT (id) DO NOTHING;

-- Reports log table
CREATE TABLE IF NOT EXISTS public.insights_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  streamer_id uuid NOT NULL,
  title text NOT NULL,
  period_start date NOT NULL,
  period_end date NOT NULL,
  storage_path text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.insights_reports ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Streamer can view own reports" ON public.insights_reports;
CREATE POLICY "Streamer can view own reports" ON public.insights_reports
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = insights_reports.streamer_id
      AND s.user_id = auth.uid()
  )
);
