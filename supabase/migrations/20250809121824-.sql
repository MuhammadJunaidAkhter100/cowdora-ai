-- RLS performance optimization: replace auth.uid() with (select auth.uid()) in policies
-- No logic changes, only performance improvements as per Supabase guidance

-- Helper note: DROP and recreate each policy with identical name/logic

-- ai_suggestions
DROP POLICY IF EXISTS "Streamer can insert own suggestions" ON public.ai_suggestions;
CREATE POLICY "Streamer can insert own suggestions"
ON public.ai_suggestions FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = ai_suggestions.streamer_id
      AND s.user_id = (select auth.uid())
  )
);

DROP POLICY IF EXISTS "Streamer can update own suggestions" ON public.ai_suggestions;
CREATE POLICY "Streamer can update own suggestions"
ON public.ai_suggestions FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = ai_suggestions.streamer_id
      AND s.user_id = (select auth.uid())
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = ai_suggestions.streamer_id
      AND s.user_id = (select auth.uid())
  )
);

DROP POLICY IF EXISTS "Streamer can view own suggestions" ON public.ai_suggestions;
CREATE POLICY "Streamer can view own suggestions"
ON public.ai_suggestions FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = ai_suggestions.streamer_id
      AND s.user_id = (select auth.uid())
  )
);

-- chat_messages
DROP POLICY IF EXISTS "Authors and owning streamer can read messages" ON public.chat_messages;
CREATE POLICY "Authors and owning streamer can read messages"
ON public.chat_messages FOR SELECT
USING (
  ((select auth.uid()) = user_id)
  OR EXISTS (
    SELECT 1
    FROM public.streams st
    JOIN public.streamers sr ON sr.id = st.streamer_id
    WHERE st.id = chat_messages.stream_id
      AND sr.user_id = (select auth.uid())
  )
);

DROP POLICY IF EXISTS "Message author can insert their messages" ON public.chat_messages;
CREATE POLICY "Message author can insert their messages"
ON public.chat_messages FOR INSERT
WITH CHECK ((select auth.uid()) = user_id);

-- engagement_events
DROP POLICY IF EXISTS "Streamer can read engagement events for their channel" ON public.engagement_events;
CREATE POLICY "Streamer can read engagement events for their channel"
ON public.engagement_events FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = engagement_events.streamer_id
      AND s.user_id = (select auth.uid())
  )
);

DROP POLICY IF EXISTS "Streamers can award points to viewers" ON public.engagement_events;
CREATE POLICY "Streamers can award points to viewers"
ON public.engagement_events FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = engagement_events.streamer_id
      AND s.user_id = (select auth.uid())
  )
);

DROP POLICY IF EXISTS "User can read own engagement events" ON public.engagement_events;
CREATE POLICY "User can read own engagement events"
ON public.engagement_events FOR SELECT
USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can record zero-point events for themselves" ON public.engagement_events;
CREATE POLICY "Users can record zero-point events for themselves"
ON public.engagement_events FOR INSERT
WITH CHECK (((select auth.uid()) = user_id) AND (points_awarded = 0));

-- oauth_states
DROP POLICY IF EXISTS "Only owner can manage own oauth_states" ON public.oauth_states;
CREATE POLICY "Only owner can manage own oauth_states"
ON public.oauth_states FOR ALL
USING ((select auth.uid()) = user_id)
WITH CHECK ((select auth.uid()) = user_id);

-- twitch_connections
DROP POLICY IF EXISTS "User can delete own twitch connection" ON public.twitch_connections;
CREATE POLICY "User can delete own twitch connection"
ON public.twitch_connections FOR DELETE
USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "User can insert own twitch connection" ON public.twitch_connections;
CREATE POLICY "User can insert own twitch connection"
ON public.twitch_connections FOR INSERT
WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "User can update own twitch connection" ON public.twitch_connections;
CREATE POLICY "User can update own twitch connection"
ON public.twitch_connections FOR UPDATE
USING ((select auth.uid()) = user_id)
WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "User can view own twitch connection" ON public.twitch_connections;
CREATE POLICY "User can view own twitch connection"
ON public.twitch_connections FOR SELECT
USING ((select auth.uid()) = user_id);

-- profiles
DROP POLICY IF EXISTS "Users can delete their own profile" ON public.profiles;
CREATE POLICY "Users can delete their own profile"
ON public.profiles FOR DELETE
USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile"
ON public.profiles FOR INSERT
WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
ON public.profiles FOR UPDATE
USING ((select auth.uid()) = user_id);

-- streamers
DROP POLICY IF EXISTS "Streamer can manage their streamer record" ON public.streamers;
CREATE POLICY "Streamer can manage their streamer record"
ON public.streamers FOR ALL
USING ((select auth.uid()) = user_id)
WITH CHECK ((select auth.uid()) = user_id);

-- viewers
DROP POLICY IF EXISTS "Viewer can manage their viewer record" ON public.viewers;
CREATE POLICY "Viewer can manage their viewer record"
ON public.viewers FOR ALL
USING ((select auth.uid()) = user_id)
WITH CHECK ((select auth.uid()) = user_id);

-- streams
DROP POLICY IF EXISTS "Streamer can manage their streams" ON public.streams;
CREATE POLICY "Streamer can manage their streams"
ON public.streams FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = streams.streamer_id
      AND s.user_id = (select auth.uid())
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = streams.streamer_id
      AND s.user_id = (select auth.uid())
  )
);

-- rewards
DROP POLICY IF EXISTS "Streamer can manage their rewards" ON public.rewards;
CREATE POLICY "Streamer can manage their rewards"
ON public.rewards FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = rewards.streamer_id
      AND s.user_id = (select auth.uid())
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = rewards.streamer_id
      AND s.user_id = (select auth.uid())
  )
);

-- polls
DROP POLICY IF EXISTS "Streamer can manage their polls" ON public.polls;
CREATE POLICY "Streamer can manage their polls"
ON public.polls FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = polls.streamer_id
      AND s.user_id = (select auth.uid())
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = polls.streamer_id
      AND s.user_id = (select auth.uid())
  )
);

-- reward_redemptions
DROP POLICY IF EXISTS "Streamer can view and update redemptions of their rewards" ON public.reward_redemptions;
CREATE POLICY "Streamer can view and update redemptions of their rewards"
ON public.reward_redemptions FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.rewards r
    JOIN public.streamers s ON s.id = r.streamer_id
    WHERE r.id = reward_redemptions.reward_id
      AND s.user_id = (select auth.uid())
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.rewards r
    JOIN public.streamers s ON s.id = r.streamer_id
    WHERE r.id = reward_redemptions.reward_id
      AND s.user_id = (select auth.uid())
  )
);

DROP POLICY IF EXISTS "Viewer can create own redemptions" ON public.reward_redemptions;
CREATE POLICY "Viewer can create own redemptions"
ON public.reward_redemptions FOR INSERT
WITH CHECK ((select auth.uid()) = viewer_user_id);

DROP POLICY IF EXISTS "Viewer can view own redemptions" ON public.reward_redemptions;
CREATE POLICY "Viewer can view own redemptions"
ON public.reward_redemptions FOR SELECT
USING ((select auth.uid()) = viewer_user_id);

-- viewer_achievements
DROP POLICY IF EXISTS "User can insert own viewer_achievements" ON public.viewer_achievements;
CREATE POLICY "User can insert own viewer_achievements"
ON public.viewer_achievements FOR INSERT
WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "User can read own viewer_achievements" ON public.viewer_achievements;
CREATE POLICY "User can read own viewer_achievements"
ON public.viewer_achievements FOR SELECT
USING ((select auth.uid()) = user_id);

-- poll_votes
DROP POLICY IF EXISTS "Streamer can view votes for their polls" ON public.poll_votes;
CREATE POLICY "Streamer can view votes for their polls"
ON public.poll_votes FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.polls p
    JOIN public.streamers s ON s.id = p.streamer_id
    WHERE p.id = poll_votes.poll_id
      AND s.user_id = (select auth.uid())
  )
);

DROP POLICY IF EXISTS "User can insert own vote" ON public.poll_votes;
CREATE POLICY "User can insert own vote"
ON public.poll_votes FOR INSERT
WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "User can view own votes" ON public.poll_votes;
CREATE POLICY "User can view own votes"
ON public.poll_votes FOR SELECT
USING ((select auth.uid()) = user_id);

-- analytics tables
DROP POLICY IF EXISTS "Streamer can view own sentiment analytics" ON public.analytics_sentiment_agg;
CREATE POLICY "Streamer can view own sentiment analytics"
ON public.analytics_sentiment_agg FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = analytics_sentiment_agg.streamer_id
      AND s.user_id = (select auth.uid())
  )
);

DROP POLICY IF EXISTS "Streamer can view own DAU rows" ON public.analytics_daily_active_viewers;
CREATE POLICY "Streamer can view own DAU rows"
ON public.analytics_daily_active_viewers FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = analytics_daily_active_viewers.streamer_id
      AND s.user_id = (select auth.uid())
  )
);
