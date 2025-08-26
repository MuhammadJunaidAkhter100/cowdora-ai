-- Phase 4 enhancements: chat message points + reward webhook queue

-- 1) Award engagement points on chat messages
CREATE OR REPLACE FUNCTION public.after_chat_message_award()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_streamer uuid;
BEGIN
  SELECT streamer_id INTO v_streamer FROM public.streams WHERE id = NEW.stream_id;
  IF v_streamer IS NULL THEN
    RETURN NEW;
  END IF;
  PERFORM public.award_viewer_engagement_points(NEW.user_id, v_streamer, NEW.stream_id, 'chat_message', 1);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_after_chat_message_award ON public.chat_messages;
CREATE TRIGGER trg_after_chat_message_award
AFTER INSERT ON public.chat_messages
FOR EACH ROW
EXECUTE FUNCTION public.after_chat_message_award();

-- 2) Reward redemption webhook queue
ALTER TABLE public.rewards ADD COLUMN IF NOT EXISTS webhook_url text;

CREATE TABLE IF NOT EXISTS public.webhook_dispatches (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  status text not null default 'pending',
  url text not null,
  payload jsonb not null,
  redemption_id uuid
);

ALTER TABLE public.webhook_dispatches ENABLE ROW LEVEL SECURITY;
-- No SELECT policy added -> not exposed via API; inserts are from triggers (bypass RLS)

CREATE OR REPLACE FUNCTION public.enqueue_reward_webhook()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_url text;
BEGIN
  SELECT webhook_url INTO v_url FROM public.rewards WHERE id = NEW.reward_id;
  IF v_url IS NULL OR length(v_url) = 0 THEN
    RETURN NEW;
  END IF;
  INSERT INTO public.webhook_dispatches(url, payload, redemption_id)
  VALUES (
    v_url,
    jsonb_build_object(
      'type', 'reward_redeemed',
      'reward_id', NEW.reward_id,
      'viewer_user_id', NEW.viewer_user_id,
      'stream_id', NEW.stream_id,
      'status', NEW.status,
      'created_at', NEW.created_at
    ),
    NEW.id
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enqueue_reward_webhook ON public.reward_redemptions;
CREATE TRIGGER trg_enqueue_reward_webhook
AFTER INSERT ON public.reward_redemptions
FOR EACH ROW
EXECUTE FUNCTION public.enqueue_reward_webhook();