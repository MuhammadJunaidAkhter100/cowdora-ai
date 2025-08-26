-- Ensure DAU trigger and retention view exist (follow-up)

-- Create trigger on engagement_events to track DAU
DROP TRIGGER IF EXISTS trg_track_daily_active_viewer ON public.engagement_events;
CREATE TRIGGER trg_track_daily_active_viewer
AFTER INSERT ON public.engagement_events
FOR EACH ROW
EXECUTE FUNCTION public.track_daily_active_viewer();

-- (Re)create retention view consumed by the UI
DROP VIEW IF EXISTS public.analytics_viewer_retention;
CREATE VIEW public.analytics_viewer_retention
AS
WITH base AS (
  SELECT streamer_id, bucket_date, user_id
  FROM public.analytics_daily_active_viewers
)
SELECT
  b.streamer_id,
  b.bucket_date,
  COUNT(DISTINCT b.user_id) AS dau,
  (
    SELECT COUNT(DISTINCT b2.user_id)
    FROM base b2
    WHERE b2.streamer_id = b.streamer_id
      AND b2.bucket_date = b.bucket_date
      AND EXISTS (
        SELECT 1
        FROM base p
        WHERE p.streamer_id = b.streamer_id
          AND p.user_id = b2.user_id
          AND p.bucket_date BETWEEN b.bucket_date - INTERVAL '7 days' AND b.bucket_date - INTERVAL '1 day'
      )
  ) AS returning_7d
FROM base b
GROUP BY b.streamer_id, b.bucket_date
ORDER BY b.bucket_date;