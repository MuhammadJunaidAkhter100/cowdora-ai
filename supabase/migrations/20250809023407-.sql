-- Add explicit deny-all RLS policy to satisfy linter for webhook_dispatches
CREATE POLICY "No access to webhook dispatches"
ON public.webhook_dispatches
FOR ALL
TO authenticated
USING (false)
WITH CHECK (false);