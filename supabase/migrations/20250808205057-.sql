-- Phase 1: Backend Infrastructure & Database Setup for StreamPulse
-- Enable required extension for UUID generation
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Utility: automatic updated_at
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1) Profiles - general user info and role
CREATE TABLE IF NOT EXISTS public.profiles (
  user_id UUID PRIMARY KEY,
  display_name TEXT,
  avatar_url TEXT,
  role TEXT DEFAULT 'viewer' CHECK (role IN ('streamer','viewer','both')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Profiles are viewable by everyone"
ON public.profiles FOR SELECT USING (true);

CREATE POLICY "Users can insert their own profile"
ON public.profiles FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own profile"
ON public.profiles FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own profile"
ON public.profiles FOR DELETE
USING (auth.uid() = user_id);

CREATE TRIGGER update_profiles_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2) Streamers - one per streamer account
CREATE TABLE IF NOT EXISTS public.streamers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE,
  channel_name TEXT,
  twitch_user_id TEXT,
  settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.streamers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Streamer can manage their streamer record"
ON public.streamers
FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER update_streamers_updated_at
BEFORE UPDATE ON public.streamers
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3) Viewers - loyalty/level progress per user
CREATE TABLE IF NOT EXISTS public.viewers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE,
  display_name TEXT,
  loyalty_points INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 1,
  badges TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.viewers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Viewer can manage their viewer record"
ON public.viewers
FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER update_viewers_updated_at
BEFORE UPDATE ON public.viewers
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4) Streams - each live session
CREATE TABLE IF NOT EXISTS public.streams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  streamer_id UUID NOT NULL REFERENCES public.streamers(id) ON DELETE CASCADE,
  title TEXT,
  category TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  is_live BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_streams_streamer_id ON public.streams(streamer_id);

ALTER TABLE public.streams ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Streamer can manage their streams"
ON public.streams
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = streams.streamer_id AND s.user_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = streams.streamer_id AND s.user_id = auth.uid()
  )
);

CREATE TRIGGER update_streams_updated_at
BEFORE UPDATE ON public.streams
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 5) Chat Messages - with sentiment fields
CREATE TABLE IF NOT EXISTS public.chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stream_id UUID NOT NULL REFERENCES public.streams(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  username TEXT,
  message TEXT NOT NULL,
  sentiment_label TEXT,
  sentiment_score NUMERIC(4,3),
  sentiment_confidence NUMERIC(4,3),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_stream_id ON public.chat_messages(stream_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_created_at ON public.chat_messages(created_at);

ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Message author can insert their messages"
ON public.chat_messages
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Authors and owning streamer can read messages"
ON public.chat_messages
FOR SELECT
USING (
  auth.uid() = user_id
  OR EXISTS (
    SELECT 1
    FROM public.streams st
    JOIN public.streamers sr ON sr.id = st.streamer_id
    WHERE st.id = chat_messages.stream_id AND sr.user_id = auth.uid()
  )
);

-- 6) Polls - options and running results
CREATE TABLE IF NOT EXISTS public.polls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  streamer_id UUID NOT NULL REFERENCES public.streamers(id) ON DELETE CASCADE,
  stream_id UUID REFERENCES public.streams(id) ON DELETE SET NULL,
  question TEXT NOT NULL,
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  results JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_polls_streamer_id ON public.polls(streamer_id);

ALTER TABLE public.polls ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Everyone can view polls"
ON public.polls FOR SELECT USING (true);

CREATE POLICY "Streamer can manage their polls"
ON public.polls
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.streamers s WHERE s.id = polls.streamer_id AND s.user_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.streamers s WHERE s.id = polls.streamer_id AND s.user_id = auth.uid()
  )
);

CREATE TRIGGER update_polls_updated_at
BEFORE UPDATE ON public.polls
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 7) Rewards & Redemptions
CREATE TABLE IF NOT EXISTS public.rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  streamer_id UUID NOT NULL REFERENCES public.streamers(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  cost_points INTEGER NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rewards_streamer_id ON public.rewards(streamer_id);

ALTER TABLE public.rewards ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Everyone can view rewards"
ON public.rewards FOR SELECT USING (true);

CREATE POLICY "Streamer can manage their rewards"
ON public.rewards
FOR ALL
USING (
  EXISTS (SELECT 1 FROM public.streamers s WHERE s.id = rewards.streamer_id AND s.user_id = auth.uid())
)
WITH CHECK (
  EXISTS (SELECT 1 FROM public.streamers s WHERE s.id = rewards.streamer_id AND s.user_id = auth.uid())
);

CREATE TRIGGER update_rewards_updated_at
BEFORE UPDATE ON public.rewards
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.reward_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reward_id UUID NOT NULL REFERENCES public.rewards(id) ON DELETE CASCADE,
  viewer_user_id UUID NOT NULL,
  stream_id UUID REFERENCES public.streams(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_redemptions_reward_id ON public.reward_redemptions(reward_id);
CREATE INDEX IF NOT EXISTS idx_redemptions_viewer_user_id ON public.reward_redemptions(viewer_user_id);

ALTER TABLE public.reward_redemptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Viewer can view own redemptions"
ON public.reward_redemptions
FOR SELECT USING (auth.uid() = viewer_user_id);

CREATE POLICY "Viewer can create own redemptions"
ON public.reward_redemptions
FOR INSERT WITH CHECK (auth.uid() = viewer_user_id);

CREATE POLICY "Streamer can view and update redemptions of their rewards"
ON public.reward_redemptions
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.rewards r
    JOIN public.streamers s ON s.id = r.streamer_id
    WHERE r.id = reward_redemptions.reward_id AND s.user_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.rewards r
    JOIN public.streamers s ON s.id = r.streamer_id
    WHERE r.id = reward_redemptions.reward_id AND s.user_id = auth.uid()
  )
);

-- 8) Engagement Events + Points trigger
CREATE TABLE IF NOT EXISTS public.engagement_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  streamer_id UUID NOT NULL REFERENCES public.streamers(id) ON DELETE CASCADE,
  stream_id UUID REFERENCES public.streams(id) ON DELETE SET NULL,
  type TEXT NOT NULL,
  points_awarded INTEGER NOT NULL DEFAULT 0,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_engagement_events_streamer_id ON public.engagement_events(streamer_id);
CREATE INDEX IF NOT EXISTS idx_engagement_events_user_id ON public.engagement_events(user_id);

ALTER TABLE public.engagement_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "User can read own engagement events"
ON public.engagement_events
FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Streamer can read engagement events for their channel"
ON public.engagement_events
FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.streamers s WHERE s.id = engagement_events.streamer_id AND s.user_id = auth.uid())
);

CREATE POLICY "Users can record zero-point events for themselves"
ON public.engagement_events
FOR INSERT WITH CHECK (auth.uid() = user_id AND points_awarded = 0);

CREATE POLICY "Streamers can award points to viewers"
ON public.engagement_events
FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.streamers s WHERE s.id = engagement_events.streamer_id AND s.user_id = auth.uid())
);

CREATE OR REPLACE FUNCTION public.award_points_on_engagement()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.points_awarded > 0 THEN
    UPDATE public.viewers
    SET loyalty_points = loyalty_points + NEW.points_awarded,
        updated_at = now()
    WHERE user_id = NEW.user_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_award_points ON public.engagement_events;
CREATE TRIGGER trg_award_points
AFTER INSERT ON public.engagement_events
FOR EACH ROW EXECUTE FUNCTION public.award_points_on_engagement();

-- 9) Realtime publications for live updates
ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.polls;
ALTER PUBLICATION supabase_realtime ADD TABLE public.streams;
ALTER PUBLICATION supabase_realtime ADD TABLE public.engagement_events;
ALTER PUBLICATION supabase_realtime ADD TABLE public.reward_redemptions;