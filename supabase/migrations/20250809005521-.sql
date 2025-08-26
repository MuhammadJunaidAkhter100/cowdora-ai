-- Enable rich realtime payloads and add table to publication
ALTER TABLE public.engagement_events REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.engagement_events;