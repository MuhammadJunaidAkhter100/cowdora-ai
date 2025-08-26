-- Additional performance indexes
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='idx_streams_streamer_live_started'
  ) THEN
    CREATE INDEX idx_streams_streamer_live_started
      ON public.streams (streamer_id, is_live, started_at);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='idx_minutes_stream_minute'
  ) THEN
    CREATE INDEX idx_minutes_stream_minute
      ON public.analytics_stream_minute_counts (stream_id, minute_start);
  END IF;
END $$;

-- Enable realtime with full row data where needed
-- 1) chat_messages
DO $$ BEGIN
  -- Set replica identity full (safe if already set)
  EXECUTE 'ALTER TABLE public.chat_messages REPLICA IDENTITY FULL';
EXCEPTION WHEN OTHERS THEN
  -- ignore if not permitted or already set
  NULL;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname='public' AND tablename='chat_messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;
  END IF;
END $$;

-- 2) engagement_events
DO $$ BEGIN
  EXECUTE 'ALTER TABLE public.engagement_events REPLICA IDENTITY FULL';
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname='public' AND tablename='engagement_events'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.engagement_events;
  END IF;
END $$;

-- 3) reward_redemptions (used by admin UI realtime refresh)
DO $$ BEGIN
  EXECUTE 'ALTER TABLE public.reward_redemptions REPLICA IDENTITY FULL';
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname='public' AND tablename='reward_redemptions'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.reward_redemptions;
  END IF;
END $$;