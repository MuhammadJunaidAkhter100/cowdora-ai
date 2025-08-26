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

function htmlResponse(body: string) {
  return `<!doctype html><html><head><meta charset="utf-8"/><title>Twitch Connected</title></head><body style="font-family:system-ui;padding:24px;">${body}</body></html>`;
}

serve(async (req) => {
  // CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");

    if (!code || !state) {
      return new Response(htmlResponse("<h2>Missing code or state</h2>"), { headers: { ...corsHeaders, "Content-Type": "text/html" } });
    }

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const TWITCH_CLIENT_ID = Deno.env.get("TWITCH_CLIENT_ID");
    const TWITCH_CLIENT_SECRET = Deno.env.get("TWITCH_CLIENT_SECRET");

    if (!TWITCH_CLIENT_ID || !TWITCH_CLIENT_SECRET) {
      return new Response(htmlResponse("<h2>Server not configured</h2><p>Missing Twitch credentials.</p>"), { headers: { ...corsHeaders, "Content-Type": "text/html" } });
    }

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Resolve state -> user_id
    const { data: stateRow, error: stateErr } = await admin
      .from("oauth_states")
      .select("user_id, created_at")
      .eq("state", state)
      .eq("provider", "twitch")
      .maybeSingle();

    if (stateErr || !stateRow?.user_id) {
      return new Response(htmlResponse("<h2>Invalid or expired state</h2>"), { headers: { ...corsHeaders, "Content-Type": "text/html" } });
    }

    const userId = stateRow.user_id as string;

    // Exchange code for tokens
    const projectRef = "uzpcizqamedncddsluqo";
    const redirectUri = `https://${projectRef}.functions.supabase.co/functions/v1/twitch-oauth-callback`;

    const tokenResp = await fetch("https://id.twitch.tv/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: TWITCH_CLIENT_ID,
        client_secret: TWITCH_CLIENT_SECRET,
        code,
        grant_type: "authorization_code",
        redirect_uri: redirectUri,
      }),
    });

    if (!tokenResp.ok) {
      const t = await tokenResp.text();
      console.error("Twitch token exchange failed:", t);
      return new Response(htmlResponse(`<h2>Token exchange failed</h2><pre>${t}</pre>`), { headers: { ...corsHeaders, "Content-Type": "text/html" } });
    }

    const tokenData = await tokenResp.json();
    const accessToken: string = tokenData.access_token;
    const refreshToken: string = tokenData.refresh_token;
    const scope: string[] = tokenData.scope || [];
    const expiresIn: number = tokenData.expires_in || 0;
    const expiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();

    // Fetch user info
    const userResp = await fetch("https://api.twitch.tv/helix/users", {
      headers: {
        "Client-Id": TWITCH_CLIENT_ID,
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!userResp.ok) {
      const t = await userResp.text();
      console.error("Twitch users fetch failed:", t);
      return new Response(htmlResponse(`<h2>Failed to fetch user</h2><pre>${t}</pre>`), { headers: { ...corsHeaders, "Content-Type": "text/html" } });
    }

    const userJson = await userResp.json();
    const u = userJson.data?.[0];
    if (!u?.id) {
      return new Response(htmlResponse("<h2>Invalid user response from Twitch</h2>"), { headers: { ...corsHeaders, "Content-Type": "text/html" } });
    }

    // Upsert connection
    const { error: upsertErr } = await admin
      .from("twitch_connections")
      .upsert({
        user_id: userId,
        access_token: accessToken,
        refresh_token: refreshToken,
        scope,
        expires_at: expiresAt,
        broadcaster_id: u.id,
        login: u.login,
        display_name: u.display_name,
      }, { onConflict: "user_id" });

    if (upsertErr) {
      console.error("Upsert twitch_connections failed:", upsertErr);
      return new Response(htmlResponse("<h2>Failed to save connection</h2>"), { headers: { ...corsHeaders, "Content-Type": "text/html" } });
    }

    // Cleanup state
    await admin.from("oauth_states").delete().eq("state", state);

    const successHtml = `
      <h2>Twitch Connected ✅</h2>
      <p>You can close this window.</p>
      <script>
        try {
          if (window.opener) {
            window.opener.postMessage({ type: 'twitch_connected' }, '*');
          }
          window.close();
          setTimeout(() => { window.location.href = '/dashboard'; }, 800);
        } catch (e) { console.warn(e); }
      </script>
    `;

    return new Response(htmlResponse(successHtml), { headers: { ...corsHeaders, "Content-Type": "text/html" } });
  } catch (e) {
    console.error("twitch-oauth-callback error:", e);
    try { Sentry.captureException(e); } catch (_) {}
    return new Response(htmlResponse(`<h2>Error</h2><pre>${String(e)}</pre>`), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "text/html" },
    });
  }
});
