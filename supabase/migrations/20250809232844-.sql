-- Performance indexes for critical paths
-- Use conditional creation to avoid duplicates

-- 1) chat_messages(stream_id, created_at)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes 
    WHERE schemaname = 'public' AND indexname = 'idx_chat_messages_stream_created'
  ) THEN
    CREATE INDEX idx_chat_messages_stream_created
      ON public.chat_messages (stream_id, created_at);
  END IF;
END $$;

-- 2) engagement_events(streamer_id, created_at)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes 
    WHERE schemaname = 'public' AND indexname = 'idx_engagement_events_streamer_created'
  ) THEN
    CREATE INDEX idx_engagement_events_streamer_created
      ON public.engagement_events (streamer_id, created_at);
  END IF;
END $$;

-- 3) rewards(streamer_id)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes 
    WHERE schemaname = 'public' AND indexname = 'idx_rewards_streamer'
  ) THEN
    CREATE INDEX idx_rewards_streamer
      ON public.rewards (streamer_id);
  END IF;
END $$;

-- 4) reward_redemptions(reward_id, created_at)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes 
    WHERE schemaname = 'public' AND indexname = 'idx_reward_redemptions_reward_created'
  ) THEN
    CREATE INDEX idx_reward_redemptions_reward_created
      ON public.reward_redemptions (reward_id, created_at);
  END IF;
END $$;

-- 5) analytics_sentiment_agg(streamer_id, granularity, bucket_start)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes 
    WHERE schemaname = 'public' AND indexname = 'idx_analytics_sentiment_agg_streamer_gran_bucket'
  ) THEN
    CREATE INDEX idx_analytics_sentiment_agg_streamer_gran_bucket
      ON public.analytics_sentiment_agg (streamer_id, granularity, bucket_start);
  END IF;
END $$;