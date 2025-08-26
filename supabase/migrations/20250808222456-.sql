-- Phase 4 DB: polls voting, points, achievements, rewards redemption logic

-- 1) poll_votes table
CREATE TABLE IF NOT EXISTS public.poll_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id UUID NOT NULL,
  user_id UUID NOT NULL,
  choice TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (poll_id, user_id)
);
ALTER TABLE public.poll_votes ENABLE ROW LEVEL SECURITY;

-- RLS: users manage own vote; streamer can view votes on their polls
DROP POLICY IF EXISTS "User can insert own vote" ON public.poll_votes;
DROP POLICY IF EXISTS "User can view own votes" ON public.poll_votes;
DROP POLICY IF EXISTS "Streamer can view votes for their polls" ON public.poll_votes;

CREATE POLICY "User can insert own vote"
ON public.poll_votes
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "User can view own votes"
ON public.poll_votes
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Streamer can view votes for their polls"
ON public.poll_votes
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.polls p
    JOIN public.streamers s ON s.id = p.streamer_id
    WHERE p.id = poll_id AND s.user_id = auth.uid()
  )
);

CREATE INDEX IF NOT EXISTS idx_poll_votes_poll_id ON public.poll_votes(poll_id);
CREATE INDEX IF NOT EXISTS idx_poll_votes_user_id ON public.poll_votes(user_id);

-- 2) Trigger function to handle poll vote side effects
CREATE OR REPLACE FUNCTION public.handle_poll_vote()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_streamer UUID;
  v_stream UUID;
  v_results JSONB;
  v_points INT := 5;
BEGIN
  -- Only allow voting on active polls
  PERFORM 1 FROM public.polls p WHERE p.id = NEW.poll_id AND p.is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Poll is not active';
  END IF;

  -- Update polls.results JSONB count for the chosen option
  SELECT p.streamer_id, p.stream_id, COALESCE(p.results, '{}'::jsonb) INTO v_streamer, v_stream, v_results FROM public.polls p WHERE p.id = NEW.poll_id;
  v_results := jsonb_set(v_results, ARRAY[NEW.choice], COALESCE((v_results -> NEW.choice)::jsonb, '0'::jsonb) + '1'::jsonb, true);
  UPDATE public.polls SET results = v_results, updated_at = now() WHERE id = NEW.poll_id;

  -- Engagement event for voting
  INSERT INTO public.engagement_events (user_id, streamer_id, stream_id, type, metadata, points_awarded)
  VALUES (NEW.user_id, v_streamer, v_stream, 'poll_vote', jsonb_build_object('poll_id', NEW.poll_id, 'choice', NEW.choice), v_points);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_handle_poll_vote ON public.poll_votes;
CREATE TRIGGER trg_handle_poll_vote
AFTER INSERT ON public.poll_votes
FOR EACH ROW EXECUTE FUNCTION public.handle_poll_vote();

-- 3) Ensure engagement_events auto-awards points to viewers
DROP TRIGGER IF EXISTS trg_award_points_on_engagement ON public.engagement_events;
CREATE TRIGGER trg_award_points_on_engagement
AFTER INSERT ON public.engagement_events
FOR EACH ROW EXECUTE FUNCTION public.award_points_on_engagement();

-- 4) BEFORE INSERT trigger to deduct points on reward redemption atomically
CREATE OR REPLACE FUNCTION public.before_reward_redemption()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_cost INT;
  v_streamer UUID;
  v_points INT;
BEGIN
  SELECT cost_points, streamer_id INTO v_cost, v_streamer FROM public.rewards WHERE id = NEW.reward_id;
  IF v_cost IS NULL THEN RAISE EXCEPTION 'Reward not found'; END IF;

  SELECT loyalty_points INTO v_points FROM public.viewers WHERE user_id = NEW.viewer_user_id FOR UPDATE;
  IF v_points IS NULL THEN
    -- initialize viewer row if missing
    INSERT INTO public.viewers (user_id) VALUES (NEW.viewer_user_id) ON CONFLICT (id) DO NOTHING;
    SELECT loyalty_points INTO v_points FROM public.viewers WHERE user_id = NEW.viewer_user_id FOR UPDATE;
  END IF;

  IF v_points < v_cost THEN RAISE EXCEPTION 'Insufficient points'; END IF;

  UPDATE public.viewers SET loyalty_points = loyalty_points - v_cost, updated_at = now() WHERE user_id = NEW.viewer_user_id;

  -- also log event
  INSERT INTO public.engagement_events (user_id, streamer_id, stream_id, type, metadata, points_awarded)
  VALUES (NEW.viewer_user_id, v_streamer, NEW.stream_id, 'reward_redeem', jsonb_build_object('reward_id', NEW.reward_id), 0);

  NEW.status := COALESCE(NEW.status, 'pending');
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_before_reward_redemption ON public.reward_redemptions;
CREATE TRIGGER trg_before_reward_redemption
BEFORE INSERT ON public.reward_redemptions
FOR EACH ROW EXECUTE FUNCTION public.before_reward_redemption();

-- 5) Achievements tables and helper
CREATE TABLE IF NOT EXISTS public.achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  points_reward INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Everyone can read achievements" ON public.achievements;
CREATE POLICY "Everyone can read achievements" ON public.achievements FOR SELECT USING (true);

CREATE TABLE IF NOT EXISTS public.viewer_achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  achievement_id UUID NOT NULL REFERENCES public.achievements(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, achievement_id)
);
ALTER TABLE public.viewer_achievements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "User can read own viewer_achievements" ON public.viewer_achievements;
DROP POLICY IF EXISTS "User can insert own viewer_achievements" ON public.viewer_achievements;
CREATE POLICY "User can read own viewer_achievements" ON public.viewer_achievements FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "User can insert own viewer_achievements" ON public.viewer_achievements FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.award_achievement(_user uuid, _key text)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_ach achievements%ROWTYPE;
BEGIN
  SELECT * INTO v_ach FROM public.achievements WHERE key = _key;
  IF NOT FOUND THEN RETURN; END IF;
  INSERT INTO public.viewer_achievements(user_id, achievement_id)
  VALUES (_user, v_ach.id)
  ON CONFLICT (user_id, achievement_id) DO NOTHING;
  IF v_ach.points_reward > 0 THEN
    INSERT INTO public.engagement_events(user_id, streamer_id, type, metadata, points_awarded)
    VALUES (_user, NULL, 'achievement', jsonb_build_object('achievement', _key), v_ach.points_reward);
  END IF;
END;$$;

-- Seed a basic achievement
INSERT INTO public.achievements(key, title, description, points_reward)
VALUES ('first_vote', 'First Vote', 'Cast your first poll vote', 10)
ON CONFLICT (key) DO NOTHING;

-- Trigger to award first_vote on poll vote
CREATE OR REPLACE FUNCTION public.after_poll_vote_awards()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  PERFORM public.award_achievement(NEW.user_id, 'first_vote');
  RETURN NEW;
END;$$;

DROP TRIGGER IF EXISTS trg_after_poll_vote_awards ON public.poll_votes;
CREATE TRIGGER trg_after_poll_vote_awards
AFTER INSERT ON public.poll_votes
FOR EACH ROW EXECUTE FUNCTION public.after_poll_vote_awards();

-- 6) Realtime
ALTER TABLE public.poll_votes REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.poll_votes;
