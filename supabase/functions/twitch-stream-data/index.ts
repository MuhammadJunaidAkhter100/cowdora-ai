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
self.addEventListener("error", (e: any) => Sentry.captureException((e as any)?.error ?? new Error(String(e?.message || "Edge error"))));

async function refreshTokenIfNeeded(admin: any, row: any, clientId: string, clientSecret: string) {
  const expiresAt = new Date(row.expires_at).getTime();
  if (expiresAt - Date.now() > 60_000) return row; // valid for >60s

  const tokenResp = await fetch("https://id.twitch.tv/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: row.refresh_token,
      client_id: clientId,
      client_secret: clientSecret,
    }),
  });

  if (!tokenResp.ok) {
    const t = await tokenResp.text();
    throw new Error(`Failed to refresh token: ${t}`);
  }

  const tokenData = await tokenResp.json();
  const updated = {
    ...row,
    access_token: tokenData.access_token,
    refresh_token: tokenData.refresh_token ?? row.refresh_token,
    scope: tokenData.scope || row.scope,
    expires_at: new Date(Date.now() + (tokenData.expires_in || 3600) * 1000).toISOString(),
  };

  const { error } = await admin
    .from("twitch_connections")
    .update({
      access_token: updated.access_token,
      refresh_token: updated.refresh_token,
      scope: updated.scope,
      expires_at: updated.expires_at,
    })
    .eq("user_id", row.user_id);
  if (error) throw error;

  return updated;
}

// simple per-user rate limit: 1 request / 10s
const rl = new Map<string, number>();

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const TWITCH_CLIENT_ID = Deno.env.get("TWITCH_CLIENT_ID");
    const TWITCH_CLIENT_SECRET = Deno.env.get("TWITCH_CLIENT_SECRET");
    if (!TWITCH_CLIENT_ID || !TWITCH_CLIENT_SECRET) {
      return new Response(JSON.stringify({ error: "Server missing Twitch credentials" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: req.headers.get("Authorization") || "" } },
    });
    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const userId = userData.user.id as string;

    // rate limit check
    const now = Date.now();
    const last = rl.get(userId) || 0;
    if (now - last < 10_000) {
      return new Response(JSON.stringify({ error: "rate_limited" }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json", "Retry-After": "10" },
      });
    }
    rl.set(userId, now);

    const { data: conn, error: connErr } = await admin
      .from("twitch_connections")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();

    if (connErr || !conn) {
      return new Response(JSON.stringify({ error: "Twitch not connected" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const fresh = await refreshTokenIfNeeded(admin, conn, TWITCH_CLIENT_ID, TWITCH_CLIENT_SECRET);

    // Fetch stream info
    const streamResp = await fetch(`https://api.twitch.tv/helix/streams?user_id=${fresh.broadcaster_id}`, {
      headers: {
        "Client-Id": TWITCH_CLIENT_ID,
        Authorization: `Bearer ${fresh.access_token}`,
      },
    });
    const streamJson = await streamResp.json().catch(() => ({}));
    const stream = streamJson.data?.[0] || null;

    // Followers count (best-effort)
    let followersTotal: number | null = null;
    try {
      const follResp = await fetch(`https://api.twitch.tv/helix/users/follows?to_id=${fresh.broadcaster_id}`, {
        headers: {
          "Client-Id": TWITCH_CLIENT_ID,
          Authorization: `Bearer ${fresh.access_token}`,
        },
      });
      if (follResp.ok) {
        const follJson = await follResp.json();
        followersTotal = follJson.total ?? null;
      }
    } catch (e) {
      console.warn("Followers fetch failed", e);
    }

    return new Response(JSON.stringify({
      live: Boolean(stream),
      viewer_count: stream?.viewer_count ?? 0,
      title: stream?.title ?? null,
      game_name: stream?.game_name ?? null,
      followers: followersTotal,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "private, max-age=15" } });
  } catch (e) {
    console.error("twitch-stream-data error:", e);
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
