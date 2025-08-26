-- Create a function that returns leaderboard for the current active stream only
CREATE OR REPLACE FUNCTION public.get_public_leaderboard_for_active_stream(p_streamer_id uuid, p_limit integer DEFAULT 25)
RETURNS TABLE(user_id uuid, points bigint, name text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_stream_id uuid;
BEGIN
  -- Find the most recent active stream for this streamer
  SELECT id INTO v_stream_id
  FROM public.streams
  WHERE streamer_id = p_streamer_id AND is_live = true
  ORDER BY started_at DESC
  LIMIT 1;

  -- If no active stream, return empty set
  IF v_stream_id IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  WITH agg AS (
    SELECT e.user_id, SUM(e.points_awarded)::bigint AS points
    FROM public.engagement_events e
    WHERE e.streamer_id = p_streamer_id AND e.stream_id = v_stream_id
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