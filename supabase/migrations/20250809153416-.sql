-- Performance indexes for frequent queries
-- Chat messages by stream and time + sentiment
CREATE INDEX IF NOT EXISTS idx_chat_messages_stream_created ON public.chat_messages (stream_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_messages_stream_sent_notnull_created ON public.chat_messages (stream_id, created_at DESC) WHERE sentiment_score IS NOT NULL;

-- Engagement events by streamer over time
CREATE INDEX IF NOT EXISTS idx_engagement_events_streamer_created ON public.engagement_events (streamer_id, created_at DESC);

-- Streams: active by streamer, ordered by start time
CREATE INDEX IF NOT EXISTS idx_streams_streamer_live_started ON public.streams (streamer_id, is_live, started_at DESC);

-- Polls: active by streamer ordered by created_at
CREATE INDEX IF NOT EXISTS idx_polls_streamer_active_created ON public.polls (streamer_id, is_active, created_at DESC);

-- Sentiment aggregates: by streamer, granularity and time range
CREATE INDEX IF NOT EXISTS idx_analytics_sentiment_streamer_gran_bucket ON public.analytics_sentiment_agg (streamer_id, granularity, bucket_start);

-- Daily active viewers by streamer and date
CREATE INDEX IF NOT EXISTS idx_analytics_dau_streamer_date ON public.analytics_daily_active_viewers (streamer_id, bucket_date);

-- Per-minute counts by stream and minute
CREATE INDEX IF NOT EXISTS idx_analytics_minute_counts_stream_minute ON public.analytics_stream_minute_counts (stream_id, minute_start);

-- Insights reports list by streamer and created_at
CREATE INDEX IF NOT EXISTS idx_insights_reports_streamer_created ON public.insights_reports (streamer_id, created_at);

-- Twitch connections lookups
CREATE INDEX IF NOT EXISTS idx_twitch_connections_user_id ON public.twitch_connections (user_id);
CREATE INDEX IF NOT EXISTS idx_twitch_connections_broadcaster_id ON public.twitch_connections (broadcaster_id);
