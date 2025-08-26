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

// rate limit: one award per user per 60s
const rl = new Map<string, number>();

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { streamer_id } = await req.json();

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const accessToken = req.headers.get("Authorization")?.replace("Bearer ", "");
    if (!accessToken) return new Response(JSON.stringify({ error: "missing token" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { global: { headers: { Authorization: `Bearer ${accessToken}` } } });
    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data: userRes, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userRes?.user) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const userId = userRes.user.id as string;

    if (!streamer_id) return new Response(JSON.stringify({ error: "streamer_id required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const now = Date.now();
    const last = rl.get(userId) || 0;
    if (now - last < 60_000) {
      return new Response(JSON.stringify({ error: "rate_limited" }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json", "Retry-After": "60" },
      });
    }
    rl.set(userId, now);

    // Award +1 point securely via service role (RLS bypass), after verifying user
    const { error } = await admin.from("engagement_events").insert({ user_id: userId, streamer_id, type: "watch_minute", metadata: { source: "heartbeat" }, points_awarded: 1 });
    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    try { Sentry.captureException(e); } catch (_) {}
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
