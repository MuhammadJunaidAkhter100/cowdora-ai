-- Enable RLS and add SELECT policies for analytics tables missing protections
-- 1) Cohorts Weekly
ALTER TABLE public.analytics_cohorts_weekly ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Streamer can view own cohorts weekly" ON public.analytics_cohorts_weekly;
CREATE POLICY "Streamer can view own cohorts weekly"
ON public.analytics_cohorts_weekly
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = analytics_cohorts_weekly.streamer_id
      AND s.user_id = (select auth.uid())
  )
);

-- 2) Peaks
ALTER TABLE public.analytics_peaks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Streamer can view own peaks" ON public.analytics_peaks;
CREATE POLICY "Streamer can view own peaks"
ON public.analytics_peaks
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = analytics_peaks.streamer_id
      AND s.user_id = (select auth.uid())
  )
);

-- 3) Stream comparisons
ALTER TABLE public.analytics_stream_comparisons ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Streamer can view own stream comparisons" ON public.analytics_stream_comparisons;
CREATE POLICY "Streamer can view own stream comparisons"
ON public.analytics_stream_comparisons
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = analytics_stream_comparisons.streamer_id
      AND s.user_id = (select auth.uid())
  )
);

-- 4) Stream minute counts (no streamer_id column; resolve via streams)
ALTER TABLE public.analytics_stream_minute_counts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Streamer can view own minute counts" ON public.analytics_stream_minute_counts;
CREATE POLICY "Streamer can view own minute counts"
ON public.analytics_stream_minute_counts
FOR SELECT
USING (
  EXISTS (
    SELECT 1
    FROM public.streams st
    JOIN public.streamers s ON s.id = st.streamer_id
    WHERE st.id = analytics_stream_minute_counts.stream_id
      AND s.user_id = (select auth.uid())
  )
);

-- 5) Viewer journey
ALTER TABLE public.analytics_viewer_journey ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Streamer can view own viewer journey" ON public.analytics_viewer_journey;
CREATE POLICY "Streamer can view own viewer journey"
ON public.analytics_viewer_journey
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = analytics_viewer_journey.streamer_id
      AND s.user_id = (select auth.uid())
  )
);

-- 6) Viewer retention
ALTER TABLE public.analytics_viewer_retention ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Streamer can view own viewer retention" ON public.analytics_viewer_retention;
CREATE POLICY "Streamer can view own viewer retention"
ON public.analytics_viewer_retention
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = analytics_viewer_retention.streamer_id
      AND s.user_id = (select auth.uid())
  )
);
