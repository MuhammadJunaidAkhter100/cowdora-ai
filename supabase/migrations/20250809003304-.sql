-- Fix search path security issue for the function
CREATE OR REPLACE FUNCTION public.award_viewer_engagement_points(
  p_user_id UUID,
  p_streamer_id UUID,
  p_stream_id UUID,
  p_event_type TEXT,
  p_points INT DEFAULT 1
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  -- Insert engagement event
  INSERT INTO public.engagement_events (
    user_id,
    streamer_id, 
    stream_id,
    type,
    points_awarded,
    metadata
  ) VALUES (
    p_user_id,
    p_streamer_id,
    p_stream_id, 
    p_event_type,
    p_points,
    jsonb_build_object('auto_awarded', true, 'timestamp', now())
  );

  -- Update viewer points
  INSERT INTO public.viewers (user_id, loyalty_points)
  VALUES (p_user_id, p_points)
  ON CONFLICT (user_id) 
  DO UPDATE SET 
    loyalty_points = viewers.loyalty_points + p_points,
    updated_at = now();
END;
$$;