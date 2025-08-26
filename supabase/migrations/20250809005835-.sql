-- Public leaderboard RPC for viewer pages (no auth required)
CREATE OR REPLACE FUNCTION public.get_public_leaderboard_for_streamer(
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
  -- Return top aggregated points for a streamer without exposing raw events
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