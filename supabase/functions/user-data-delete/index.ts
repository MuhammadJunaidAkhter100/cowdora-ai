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

// RL: 1 delete per user per 10m
const rl = new Map<string, number>();

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    if (req.method !== "POST") return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const body = await req.json().catch(() => ({}));
    if (!body?.confirm) {
      return new Response(JSON.stringify({ error: "confirmation_required", message: "Send { \"confirm\": true } to proceed" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const { data: userRes, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userRes?.user) {
      return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const uid = userRes.user.id as string;

    const now = Date.now();
    const last = rl.get(uid) || 0;
    if (now - last < 10 * 60_000) {
      return new Response(JSON.stringify({ error: "rate_limited" }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json", "Retry-After": String(10 * 60) } });
    }
    rl.set(uid, now);

    // Delete in safe order for user-owned rows (non-destructive to other users)
    const tasks = [
      admin.from("viewer_achievements").delete().eq("user_id", uid),
      admin.from("poll_votes").delete().eq("user_id", uid),
      admin.from("reward_redemptions").delete().eq("viewer_user_id", uid),
      admin.from("engagement_events").delete().eq("user_id", uid),
      admin.from("external_identities").delete().eq("user_id", uid),
      admin.from("viewers").delete().eq("user_id", uid),
      admin.from("profiles").delete().eq("user_id", uid),
    ];
    const results = await Promise.all(tasks);
    const errors = results.map(r => r.error).filter(Boolean).map((e:any) => e.message);

    return new Response(JSON.stringify({ ok: errors.length === 0, errors }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    try { Sentry.captureException(e); } catch (_) {}
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});