-- Restrict direct REST access to analytics views and expose secure RPCs
-- Revoke SELECT from anon/authenticated on analytics views (prevent direct PostgREST access)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'analytics_cohorts_weekly') THEN
    REVOKE ALL ON public.analytics_cohorts_weekly FROM anon, authenticated;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'analytics_peaks') THEN
    REVOKE ALL ON public.analytics_peaks FROM anon, authenticated;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'analytics_stream_comparisons') THEN
    REVOKE ALL ON public.analytics_stream_comparisons FROM anon, authenticated;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'analytics_stream_minute_counts') THEN
    REVOKE ALL ON public.analytics_stream_minute_counts FROM anon, authenticated;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'analytics_viewer_journey') THEN
    REVOKE ALL ON public.analytics_viewer_journey FROM anon, authenticated;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'analytics_viewer_retention') THEN
    REVOKE ALL ON public.analytics_viewer_retention FROM anon, authenticated;
  END IF;
END $$;

-- Secure RPCs filtered by ownership (auth.uid())
CREATE OR REPLACE FUNCTION public.get_analytics_cohorts_weekly(p_streamer_id uuid)
RETURNS TABLE(cohort_week date, size bigint, retained_1w bigint)
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
STABLE
AS $$
  SELECT c.cohort_week, c.size, c.retained_1w
  FROM public.analytics_cohorts_weekly c
  JOIN public.streamers s ON s.id = c.streamer_id
  WHERE c.streamer_id = p_streamer_id
    AND s.user_id = (select auth.uid());
$$;

CREATE OR REPLACE FUNCTION public.get_analytics_peaks(p_streamer_id uuid)
RETURNS TABLE(peak_msg_minute timestamptz, peak_messages_per_min int, peak_event_minute timestamptz, peak_events_per_min int, stream_id uuid)
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
STABLE
AS $$
  SELECT p.peak_msg_minute, p.peak_messages_per_min, p.peak_event_minute, p.peak_events_per_min, p.stream_id
  FROM public.analytics_peaks p
  JOIN public.streamers s ON s.id = p.streamer_id
  WHERE p.streamer_id = p_streamer_id
    AND s.user_id = (select auth.uid());
$$;

CREATE OR REPLACE FUNCTION public.get_analytics_stream_comparisons(p_streamer_id uuid)
RETURNS TABLE(stream_id uuid, prev_stream_id uuid, duration_seconds int, duration_delta int, messages_count int, messages_delta int, events_count int, events_delta int, points_total int, points_delta int)
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
STABLE
AS $$
  SELECT sc.stream_id, sc.prev_stream_id, sc.duration_seconds, sc.duration_delta, sc.messages_count, sc.messages_delta, sc.events_count, sc.events_delta, sc.points_total, sc.points_delta
  FROM public.analytics_stream_comparisons sc
  JOIN public.streamers s ON s.id = sc.streamer_id
  WHERE sc.streamer_id = p_streamer_id
    AND s.user_id = (select auth.uid());
$$;

CREATE OR REPLACE FUNCTION public.get_analytics_minute_counts(p_stream_id uuid)
RETURNS TABLE(minute_start timestamptz, msg_count int, event_count int)
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
STABLE
AS $$
  SELECT m.minute_start, m.msg_count, m.event_count
  FROM public.analytics_stream_minute_counts m
  JOIN public.streams st ON st.id = m.stream_id
  JOIN public.streamers s ON s.id = st.streamer_id
  WHERE m.stream_id = p_stream_id
    AND s.user_id = (select auth.uid());
$$;

CREATE OR REPLACE FUNCTION public.get_analytics_viewer_retention(p_streamer_id uuid)
RETURNS TABLE(bucket_date date, dau bigint, returning_7d bigint)
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
STABLE
AS $$
  SELECT r.bucket_date, r.dau, r.returning_7d
  FROM public.analytics_viewer_retention r
  JOIN public.streamers s ON s.id = r.streamer_id
  WHERE r.streamer_id = p_streamer_id
    AND s.user_id = (select auth.uid());
$$;