-- Create production-ready RPC for leaderboard aggregation
CREATE OR REPLACE FUNCTION public.get_leaderboard_for_streamer(
  p_streamer_id uuid,
  p_limit int DEFAULT 25
)
RETURNS TABLE (
  user_id uuid,
  points bigint,
  name text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO public
AS $$
BEGIN
  -- Authorization: only the owning streamer can query their leaderboard
  IF NOT EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = p_streamer_id AND s.user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Not authorized to view this leaderboard';
  END IF;

  RETURN QUERY
  WITH agg AS (
    SELECT e.user_id, SUM(e.points_awarded)::bigint AS points
    FROM public.engagement_events e
    WHERE e.streamer_id = p_streamer_id
    GROUP BY e.user_id
    ORDER BY SUM(e.points_awarded) DESC
    LIMIT COALESCE(p_limit, 25)
  )
  SELECT a.user_id,
         a.points,
         COALESCE(p.display_name, substring(a.user_id::text, 1, 8)) AS name
  FROM agg a
  LEFT JOIN public.profiles p ON p.user_id = a.user_id;
END;
$$;

-- Helpful indexes for aggregation performance
CREATE INDEX IF NOT EXISTS idx_engagement_events_streamer_user
  ON public.engagement_events (streamer_id, user_id);

CREATE INDEX IF NOT EXISTS idx_engagement_events_streamer_created
  ON public.engagement_events (streamer_id, created_at);
