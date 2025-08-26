-- Drop duplicate indexes to resolve performance warnings
DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='idx_analytics_sentiment_agg_streamer_gran_bucket'
  ) THEN
    DROP INDEX public.idx_analytics_sentiment_agg_streamer_gran_bucket;
  END IF;
END $$;

DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='idx_minutes_stream_minute'
  ) THEN
    DROP INDEX public.idx_minutes_stream_minute;
  END IF;
END $$;

DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='idx_rewards_streamer'
  ) THEN
    DROP INDEX public.idx_rewards_streamer;
  END IF;
END $$;