-- Optimize read performance for leaderboard and chat lookups
CREATE INDEX IF NOT EXISTS idx_engagement_events_streamer_stream ON public.engagement_events (streamer_id, stream_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_stream_created ON public.chat_messages (stream_id, created_at);
CREATE INDEX IF NOT EXISTS idx_chat_messages_stream_user ON public.chat_messages (stream_id, user_id);

-- Improve name resolution in public leaderboard (active stream)
CREATE OR REPLACE FUNCTION public.get_public_leaderboard_for_active_stream(p_streamer_id uuid, p_limit integer DEFAULT 25)
RETURNS TABLE(user_id uuid, points bigint, name text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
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
         COALESCE(v.display_name, p.display_name, substring(a.user_id::text, 1, 8)) AS name
  FROM agg a
  LEFT JOIN public.viewers v ON v.user_id = a.user_id
  LEFT JOIN public.profiles p ON p.user_id = a.user_id;
END;
$function$;

-- Improve name resolution for overall leaderboard as well
CREATE OR REPLACE FUNCTION public.get_public_leaderboard_for_streamer(p_streamer_id uuid, p_limit integer DEFAULT 25)
RETURNS TABLE(user_id uuid, points bigint, name text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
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
         COALESCE(v.display_name, p.display_name, substring(a.user_id::text, 1, 8)) AS name
  FROM agg a
  LEFT JOIN public.viewers v ON v.user_id = a.user_id
  LEFT JOIN public.profiles p ON p.user_id = a.user_id;
END;
$function$;

-- New RPC to power Viewer Insights card
CREATE OR REPLACE FUNCTION public.get_viewer_insights_for_active_stream(p_streamer_id uuid)
RETURNS TABLE(total_messages bigint, unique_chatters bigint, points_total bigint, messages_per_min numeric, active_viewers_today bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_stream_id uuid;
  v_since timestamptz := now() - interval '5 minutes';
  v_today date := (now() AT TIME ZONE 'UTC')::date;
BEGIN
  -- Authorization: only the owning streamer can query insights
  IF NOT EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = p_streamer_id AND s.user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Not authorized to view insights for this streamer';
  END IF;

  -- Resolve active stream id (most recent live)
  SELECT id INTO v_stream_id
  FROM public.streams
  WHERE streamer_id = p_streamer_id AND is_live = true
  ORDER BY started_at DESC
  LIMIT 1;

  IF v_stream_id IS NULL THEN
    -- No live stream; return zeros but still include DAU today
    SELECT 0::bigint, 0::bigint, 0::bigint, 0::numeric, COALESCE((
      SELECT COUNT(*) FROM public.analytics_daily_active_viewers d
      WHERE d.streamer_id = p_streamer_id AND d.bucket_date = v_today
    ), 0)::bigint
    INTO total_messages, unique_chatters, points_total, messages_per_min, active_viewers_today;
    RETURN NEXT;
    RETURN;
  END IF;

  SELECT COUNT(*)::bigint
  INTO total_messages
  FROM public.chat_messages cm
  WHERE cm.stream_id = v_stream_id;

  SELECT COUNT(DISTINCT cm.user_id)::bigint
  INTO unique_chatters
  FROM public.chat_messages cm
  WHERE cm.stream_id = v_stream_id;

  SELECT COALESCE(SUM(e.points_awarded), 0)::bigint
  INTO points_total
  FROM public.engagement_events e
  WHERE e.stream_id = v_stream_id;

  SELECT (COUNT(*)::numeric / GREATEST(EXTRACT(EPOCH FROM (now() - v_since)) / 60.0, 1))
  INTO messages_per_min
  FROM public.chat_messages cm
  WHERE cm.stream_id = v_stream_id AND cm.created_at >= v_since;

  SELECT COUNT(*)::bigint
  INTO active_viewers_today
  FROM public.analytics_daily_active_viewers d
  WHERE d.streamer_id = p_streamer_id AND d.bucket_date = v_today;

  RETURN NEXT;
END;
$function$;