-- Fix RLS performance warnings and add missing FK indexes

-- 1) RLS policies: replace auth.uid() with (select auth.uid())
DROP POLICY IF EXISTS "Streamer can view own stream summaries" ON public.analytics_stream_summaries;
CREATE POLICY "Streamer can view own stream summaries"
ON public.analytics_stream_summaries
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = analytics_stream_summaries.streamer_id
      AND s.user_id = (select auth.uid())
  )
);

DROP POLICY IF EXISTS "Streamer can view own first-seen" ON public.analytics_viewer_first_seen;
CREATE POLICY "Streamer can view own first-seen"
ON public.analytics_viewer_first_seen
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = analytics_viewer_first_seen.streamer_id
      AND s.user_id = (select auth.uid())
  )
);

DROP POLICY IF EXISTS "Streamer can view own reports" ON public.insights_reports;
CREATE POLICY "Streamer can view own reports"
ON public.insights_reports
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = insights_reports.streamer_id
      AND s.user_id = (select auth.uid())
  )
);

-- 2) Add indexes for unindexed foreign keys
CREATE INDEX IF NOT EXISTS idx_engagement_events_stream_id ON public.engagement_events(stream_id);
CREATE INDEX IF NOT EXISTS idx_polls_stream_id ON public.polls(stream_id);
CREATE INDEX IF NOT EXISTS idx_reward_redemptions_stream_id ON public.reward_redemptions(stream_id);
CREATE INDEX IF NOT EXISTS idx_viewer_achievements_achievement_id ON public.viewer_achievements(achievement_id);