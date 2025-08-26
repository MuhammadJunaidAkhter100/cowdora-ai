-- Phase 5.2: Viewer journey, peak metrics, and dashboard widgets

-- 1) Per-minute counts for peak detection
CREATE TABLE IF NOT EXISTS public.analytics_stream_minute_counts (
  stream_id uuid NOT NULL,
  minute_start timestamptz NOT NULL,
  msg_count integer NOT NULL DEFAULT 0,
  event_count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (stream_id, minute_start)
);
CREATE INDEX IF NOT EXISTS idx_minute_counts_stream ON public.analytics_stream_minute_counts(stream_id);

-- Triggers to upsert minute counts
CREATE OR REPLACE FUNCTION public.upsert_minute_on_chat()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_min timestamptz; BEGIN
  v_min := date_trunc('minute', NEW.created_at);
  INSERT INTO public.analytics_stream_minute_counts(stream_id, minute_start, msg_count)
  VALUES (NEW.stream_id, v_min, 1)
  ON CONFLICT (stream_id, minute_start)
  DO UPDATE SET msg_count = analytics_stream_minute_counts.msg_count + 1;
  RETURN NEW;
END;$$;

DROP TRIGGER IF EXISTS trg_upsert_minute_on_chat ON public.chat_messages;
CREATE TRIGGER trg_upsert_minute_on_chat
AFTER INSERT ON public.chat_messages
FOR EACH ROW EXECUTE FUNCTION public.upsert_minute_on_chat();

CREATE OR REPLACE FUNCTION public.upsert_minute_on_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_min timestamptz; BEGIN
  IF NEW.stream_id IS NULL THEN RETURN NEW; END IF;
  v_min := date_trunc('minute', NEW.created_at);
  INSERT INTO public.analytics_stream_minute_counts(stream_id, minute_start, event_count)
  VALUES (NEW.stream_id, v_min, 1)
  ON CONFLICT (stream_id, minute_start)
  DO UPDATE SET event_count = analytics_stream_minute_counts.event_count + 1;
  RETURN NEW;
END;$$;

DROP TRIGGER IF EXISTS trg_upsert_minute_on_event ON public.engagement_events;
CREATE TRIGGER trg_upsert_minute_on_event
AFTER INSERT ON public.engagement_events
FOR EACH ROW EXECUTE FUNCTION public.upsert_minute_on_event();

-- Peaks view (per stream)
DROP VIEW IF EXISTS public.analytics_peaks;
CREATE VIEW public.analytics_peaks AS
SELECT
  s.streamer_id,
  m.stream_id,
  (SELECT minute_start FROM public.analytics_stream_minute_counts mc WHERE mc.stream_id = m.stream_id ORDER BY mc.msg_count DESC NULLS LAST LIMIT 1) AS peak_msg_minute,
  (SELECT msg_count FROM public.analytics_stream_minute_counts mc WHERE mc.stream_id = m.stream_id ORDER BY mc.msg_count DESC NULLS LAST LIMIT 1) AS peak_messages_per_min,
  (SELECT minute_start FROM public.analytics_stream_minute_counts mc WHERE mc.stream_id = m.stream_id ORDER BY mc.event_count DESC NULLS LAST LIMIT 1) AS peak_event_minute,
  (SELECT event_count FROM public.analytics_stream_minute_counts mc WHERE mc.stream_id = m.stream_id ORDER BY mc.event_count DESC NULLS LAST LIMIT 1) AS peak_events_per_min
FROM public.analytics_stream_minute_counts m
JOIN public.streams s ON s.id = m.stream_id
GROUP BY s.streamer_id, m.stream_id;

-- 2) Viewer journey aggregation
DROP VIEW IF EXISTS public.analytics_viewer_journey;
CREATE VIEW public.analytics_viewer_journey AS
WITH dau AS (
  SELECT streamer_id, user_id, bucket_date FROM public.analytics_daily_active_viewers
), ev AS (
  SELECT streamer_id, user_id, stream_id, created_at, points_awarded FROM public.engagement_events
)
SELECT
  d.streamer_id,
  d.user_id,
  MIN(d.bucket_date)::date AS first_seen,
  MAX(d.bucket_date)::date AS last_seen,
  COUNT(DISTINCT d.bucket_date) AS active_days,
  COALESCE(COUNT(DISTINCT e.stream_id), 0) AS sessions,
  COALESCE(SUM(e.points_awarded), 0) AS total_points,
  MAX(e.created_at) AS last_event_at
FROM dau d
LEFT JOIN ev e ON e.streamer_id = d.streamer_id AND e.user_id = d.user_id
GROUP BY d.streamer_id, d.user_id;

-- 3) Dashboard widgets preferences per user
CREATE TABLE IF NOT EXISTS public.dashboard_widgets (
  user_id uuid PRIMARY KEY,
  layout jsonb NOT NULL DEFAULT '{"sentimentChart":true,"sentimentTrends":true,"viewerRetention":true,"cohorts":true,"viewerJourney":true}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.dashboard_widgets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Widget owner can manage" ON public.dashboard_widgets;
CREATE POLICY "Widget owner can manage" ON public.dashboard_widgets
FOR ALL TO authenticated
USING (user_id = (select auth.uid()))
WITH CHECK (user_id = (select auth.uid()));