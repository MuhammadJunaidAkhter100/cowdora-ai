-- Create AI suggestions table for engagement assistant
CREATE TABLE IF NOT EXISTS public.ai_suggestions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  streamer_id UUID NOT NULL,
  stream_id UUID,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'medium',
  action TEXT NOT NULL DEFAULT 'Take Action',
  confidence NUMERIC NOT NULL DEFAULT 0.5,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.ai_suggestions ENABLE ROW LEVEL SECURITY;

-- Recreate policies safely
DROP POLICY IF EXISTS "Streamer can view own suggestions" ON public.ai_suggestions;
DROP POLICY IF EXISTS "Streamer can insert own suggestions" ON public.ai_suggestions;
DROP POLICY IF EXISTS "Streamer can update own suggestions" ON public.ai_suggestions;

CREATE POLICY "Streamer can view own suggestions"
ON public.ai_suggestions
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = ai_suggestions.streamer_id AND s.user_id = auth.uid()
  )
);

CREATE POLICY "Streamer can insert own suggestions"
ON public.ai_suggestions
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = ai_suggestions.streamer_id AND s.user_id = auth.uid()
  )
);

CREATE POLICY "Streamer can update own suggestions"
ON public.ai_suggestions
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = ai_suggestions.streamer_id AND s.user_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.streamers s
    WHERE s.id = ai_suggestions.streamer_id AND s.user_id = auth.uid()
  )
);

-- Helpful indexes
CREATE INDEX IF NOT EXISTS idx_ai_suggestions_streamer_id ON public.ai_suggestions(streamer_id);
CREATE INDEX IF NOT EXISTS idx_ai_suggestions_stream_id ON public.ai_suggestions(stream_id);
CREATE INDEX IF NOT EXISTS idx_ai_suggestions_created_at ON public.ai_suggestions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_suggestions_status ON public.ai_suggestions(status);

-- Trigger for updated_at
DROP TRIGGER IF EXISTS update_ai_suggestions_updated_at ON public.ai_suggestions;
CREATE TRIGGER update_ai_suggestions_updated_at
BEFORE UPDATE ON public.ai_suggestions
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Realtime config
ALTER TABLE public.ai_suggestions REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.ai_suggestions;