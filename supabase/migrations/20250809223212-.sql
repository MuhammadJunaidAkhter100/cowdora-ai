-- Fix RLS policy performance: use (select auth.uid()) to avoid per-row re-evaluation
ALTER POLICY "Owner can delete identities"
ON public.external_identities
USING (user_id = (select auth.uid()));

ALTER POLICY "Owner can insert identities"
ON public.external_identities
WITH CHECK (user_id = (select auth.uid()));

ALTER POLICY "Owner can select identities"
ON public.external_identities
USING (user_id = (select auth.uid()));

ALTER POLICY "Owner can update identities"
ON public.external_identities
USING (user_id = (select auth.uid()))
WITH CHECK (user_id = (select auth.uid()));

-- Drop duplicate indexes (keep the clearer, canonical ones)
DROP INDEX IF EXISTS public.idx_adav_streamer_date;
DROP INDEX IF EXISTS public.idx_analytics_sentiment_query;