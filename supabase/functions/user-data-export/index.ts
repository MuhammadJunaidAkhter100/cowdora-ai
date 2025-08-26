import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import * as Sentry from "https://esm.sh/@sentry/deno@7.119.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const DSN = Deno.env.get("SENTRY_DSN") || "";
const hasValidDsn = /^https?:\/\//.test(DSN);
if (hasValidDsn) {
  Sentry.init({ dsn: DSN, environment: Deno.env.get("DENO_ENV") || "production" });
}
self.addEventListener("unhandledrejection", (e: any) => Sentry.captureException(e?.reason ?? e));
self.addEventListener("error", (e: any) => Sentry.captureException((e as any)?.error ?? new Error(String((e as any)?.message || "Edge error"))));

// RL: 1 export per user per 60s
const rl = new Map<string, number>();

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const { data: userRes, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userRes?.user) {
      return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const uid = userRes.user.id as string;

    const now = Date.now();
    const last = rl.get(uid) || 0;
    if (now - last < 60_000) {
      return new Response(JSON.stringify({ error: "rate_limited" }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json", "Retry-After": "60" } });
    }
    rl.set(uid, now);

    const [profiles, streamers, viewers, identities, votes, redemptions, events] = await Promise.all([
      admin.from("profiles").select("*").eq("user_id", uid),
      admin.from("streamers").select("*").eq("user_id", uid),
      admin.from("viewers").select("*").eq("user_id", uid),
      admin.from("external_identities").select("*").eq("user_id", uid),
      admin.from("poll_votes").select("*").eq("user_id", uid),
      admin.from("reward_redemptions").select("*").eq("viewer_user_id", uid),
      admin.from("engagement_events").select("*").eq("user_id", uid),
    ]);

    const payload = {
      generated_at: new Date().toISOString(),
      user_id: uid,
      profiles: profiles.data ?? [],
      streamers: streamers.data ?? [],
      viewers: viewers.data ?? [],
      external_identities: identities.data ?? [],
      poll_votes: votes.data ?? [],
      reward_redemptions: redemptions.data ?? [],
      engagement_events: events.data ?? [],
    };

    return new Response(JSON.stringify(payload, null, 2), {
      headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  } catch (e) {
    try { Sentry.captureException(e); } catch (_) {}
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});