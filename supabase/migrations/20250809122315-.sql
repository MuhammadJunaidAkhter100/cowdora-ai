-- Consolidate and scope RLS policies to remove multiple-permissive warnings

-- ENGAGEMENT EVENTS
DROP POLICY IF EXISTS "Streamer can read engagement events for their channel" ON public.engagement_events;
DROP POLICY IF EXISTS "User can read own engagement events" ON public.engagement_events;
CREATE POLICY "Read events (self or owning streamer)"
ON public.engagement_events
FOR SELECT TO authenticated
USING (
  (user_id = (select auth.uid())) OR (
    EXISTS (
      SELECT 1 FROM public.streamers s
      WHERE s.id = engagement_events.streamer_id
        AND s.user_id = (select auth.uid())
    )
  )
);

DROP POLICY IF EXISTS "Streamers can award points to viewers" ON public.engagement_events;
DROP POLICY IF EXISTS "Users can record zero-point events for themselves" ON public.engagement_events;
CREATE POLICY "Insert events (streamer or self-zero)"
ON public.engagement_events
FOR INSERT TO authenticated
WITH CHECK (
  (points_awarded = 0 AND user_id = (select auth.uid())) OR (
    EXISTS (
      SELECT 1 FROM public.streamers s
      WHERE s.id = engagement_events.streamer_id
        AND s.user_id = (select auth.uid())
    )
  )
);

-- POLL VOTES
DROP POLICY IF EXISTS "Streamer can view votes for their polls" ON public.poll_votes;
DROP POLICY IF EXISTS "User can view own votes" ON public.poll_votes;
CREATE POLICY "Read votes (self or owning streamer)"
ON public.poll_votes
FOR SELECT TO authenticated
USING (
  (user_id = (select auth.uid())) OR (
    EXISTS (
      SELECT 1 FROM public.polls p
      JOIN public.streamers s ON s.id = p.streamer_id
      WHERE p.id = poll_votes.poll_id
        AND s.user_id = (select auth.uid())
    )
  )
);

DROP POLICY IF EXISTS "User can insert own vote" ON public.poll_votes;
CREATE POLICY "Insert own vote"
ON public.poll_votes
FOR INSERT TO authenticated
WITH CHECK ((user_id = (select auth.uid())));

-- POLLS
DROP POLICY IF EXISTS "Streamer can manage their polls" ON public.polls;
CREATE POLICY "Streamer insert polls"
ON public.polls
FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = polls.streamer_id AND s.user_id = (select auth.uid())
  )
);
CREATE POLICY "Streamer update polls"
ON public.polls
FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = polls.streamer_id AND s.user_id = (select auth.uid())
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = polls.streamer_id AND s.user_id = (select auth.uid())
  )
);
CREATE POLICY "Streamer delete polls"
ON public.polls
FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = polls.streamer_id AND s.user_id = (select auth.uid())
  )
);
-- Keep existing public SELECT policy "Everyone can view polls" as-is

-- REWARDS
DROP POLICY IF EXISTS "Streamer can manage their rewards" ON public.rewards;
CREATE POLICY "Streamer insert rewards"
ON public.rewards
FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = rewards.streamer_id AND s.user_id = (select auth.uid())
  )
);
CREATE POLICY "Streamer update rewards"
ON public.rewards
FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = rewards.streamer_id AND s.user_id = (select auth.uid())
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = rewards.streamer_id AND s.user_id = (select auth.uid())
  )
);
CREATE POLICY "Streamer delete rewards"
ON public.rewards
FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = rewards.streamer_id AND s.user_id = (select auth.uid())
  )
);
-- Keep existing public SELECT policy "Everyone can view rewards" as-is

-- REWARD REDEMPTIONS
DROP POLICY IF EXISTS "Streamer can view and update redemptions of their rewards" ON public.reward_redemptions;
DROP POLICY IF EXISTS "Viewer can create own redemptions" ON public.reward_redemptions;
DROP POLICY IF EXISTS "Viewer can view own redemptions" ON public.reward_redemptions;

CREATE POLICY "Read redemptions (viewer or owning streamer)"
ON public.reward_redemptions
FOR SELECT TO authenticated
USING (
  (viewer_user_id = (select auth.uid())) OR (
    EXISTS (
      SELECT 1 FROM public.rewards r
      JOIN public.streamers s ON s.id = r.streamer_id
      WHERE r.id = reward_redemptions.reward_id
        AND s.user_id = (select auth.uid())
    )
  )
);

CREATE POLICY "Viewer insert own redemptions"
ON public.reward_redemptions
FOR INSERT TO authenticated
WITH CHECK ((viewer_user_id = (select auth.uid())));

CREATE POLICY "Streamer update redemptions"
ON public.reward_redemptions
FOR UPDATE TO authenticated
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
