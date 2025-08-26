-- Secure RPC for Viewer Journey
CREATE OR REPLACE FUNCTION public.get_analytics_viewer_journey(
  p_streamer_id uuid,
  p_limit integer DEFAULT 10
)
RETURNS TABLE(
  user_id uuid,
  first_seen date,
  last_seen date,
  active_days bigint,
  sessions bigint,
  total_points bigint,
  last_event_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Authorization: only the owning streamer can query their viewer journey
  IF NOT EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = p_streamer_id AND s.user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Not authorized to view this viewer journey';
  END IF;

  RETURN QUERY
  SELECT v.user_id,
         v.first_seen,
         v.last_seen,
         v.active_days,
         v.sessions,
         v.total_points,
         v.last_event_at
  FROM public.analytics_viewer_journey v
  WHERE v.streamer_id = p_streamer_id
  ORDER BY v.active_days DESC
  LIMIT COALESCE(p_limit, 10);
END;
$$;

-- Optional: External identities mapping table for future identity linking
CREATE TABLE IF NOT EXISTS public.external_identities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  provider text NOT NULL,
  external_user_id text NOT NULL,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, external_user_id)
);

-- Enable RLS and add strict owner policies
ALTER TABLE public.external_identities ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='external_identities' AND policyname='Owner can select identities'
  ) THEN
    CREATE POLICY "Owner can select identities"
    ON public.external_identities
    FOR SELECT
    USING (user_id = auth.uid());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='external_identities' AND policyname='Owner can insert identities'
  ) THEN
    CREATE POLICY "Owner can insert identities"
    ON public.external_identities
    FOR INSERT
    WITH CHECK (user_id = auth.uid());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='external_identities' AND policyname='Owner can update identities'
  ) THEN
    CREATE POLICY "Owner can update identities"
    ON public.external_identities
    FOR UPDATE
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='external_identities' AND policyname='Owner can delete identities'
  ) THEN
    CREATE POLICY "Owner can delete identities"
    ON public.external_identities
    FOR DELETE
    USING (user_id = auth.uid());
  END IF;
END $$;

-- Updated_at trigger
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'update_external_identities_updated_at'
  ) THEN
    CREATE TRIGGER update_external_identities_updated_at
    BEFORE UPDATE ON public.external_identities
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END $$;
