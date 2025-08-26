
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

function b64urlToBytes(input: string): Uint8Array {
  const pad = 4 - (input.length % 4 || 4);
  const base64 = input.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat(pad === 4 ? 0 : pad);
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
function textToBytes(t: string) { return new TextEncoder().encode(t); }
function tryBase64ToBytes(s: string): Uint8Array {
  try {
    if (/^[A-Za-z0-9\-_+/=]+$/.test(s)) {
      const normalized = s.replace(/-/g, "+").replace(/_/g, "/");
      const bin = atob(normalized);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return bytes;
    }
  } catch {}
  return textToBytes(s);
}
async function verifyExt(token: string, clientId: string, secret: string) {
  const [h, p, s] = token.split(".");
  if (!h || !p || !s) throw new Error("Invalid JWT");
  const header = JSON.parse(new TextDecoder().decode(b64urlToBytes(h)));
  if (header.alg !== "HS256") throw new Error("Unsupported alg");
  const key = await crypto.subtle.importKey("raw", tryBase64ToBytes(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${h}.${p}`));
  const base64 = btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  if (base64 !== s) throw new Error("Bad signature");
  const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(p)));
  const expectedIss = `https://api.twitch.tv/extensions/${clientId}`;
  if (payload.iss !== expectedIss) throw new Error("Invalid iss");
  if (!payload.exp || Date.now() / 1000 >= payload.exp) throw new Error("Expired");
  return payload;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const EXT_CLIENT_ID = Deno.env.get("TWITCH_EXTENSION_CLIENT_ID")!;
    const EXT_SECRET = Deno.env.get("TWITCH_EXTENSION_SECRET")!;
    const userClient = createClient(SUPABASE_URL, ANON, {
      global: { headers: { Authorization: req.headers.get("Authorization") || "" } },
    });
    const admin = createClient(SUPABASE_URL, SERVICE);

    const method = req.method.toUpperCase();
    const authz = req.headers.get("authorization") || "";
    const isExtJWT = authz.startsWith("Bearer ") && authz.split(".").length === 3;

    let streamerId: string | null = null;

    // Option A: Supabase session from dashboard (preferred)
    const { data: userRes } = await userClient.auth.getUser();
    if (userRes?.user?.id) {
      const uid = userRes.user.id;
      const { data: streamer } = await admin.from("streamers").select("id, settings").eq("user_id", uid).maybeSingle();
      if (streamer?.id) streamerId = streamer.id as string;
    }

    // Option B: Twitch Extension JWT (broadcaster)
    if (!streamerId && isExtJWT) {
      try {
        const token = authz.slice(7);
        const payload = await verifyExt(token, EXT_CLIENT_ID, EXT_SECRET);
        const channelId = String(payload.channel_id || "");
        const { data: conn } = await admin.from("twitch_connections").select("*").eq("broadcaster_id", channelId).maybeSingle();
        if (conn?.user_id) {
          const { data: streamer } = await admin.from("streamers").select("id,settings").eq("user_id", conn.user_id).maybeSingle();
          if (streamer?.id) streamerId = streamer.id as string;
        }
      } catch (_) {}
    }

    if (!streamerId) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    if (method === "GET") {
      const { data: srow } = await admin.from("streamers").select("settings").eq("id", streamerId).maybeSingle();
      const settings = (srow?.settings as any) || {};
      const extension = settings.extension || { showLeaderboard: true, showSentiment: true, theme: "dark" };
      return new Response(JSON.stringify({ ok: true, extension }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    if (method === "POST") {
      const body = await req.json().catch(() => ({}));
      const next = body?.extension ?? {};
      // read current, merge and write back
      const { data: srow } = await admin.from("streamers").select("settings").eq("id", streamerId).maybeSingle();
      const settings = (srow?.settings as any) || {};
      const updated = {
        ...settings,
        extension: {
          showLeaderboard: next.showLeaderboard ?? settings?.extension?.showLeaderboard ?? true,
          showSentiment: next.showSentiment ?? settings?.extension?.showSentiment ?? true,
          theme: next.theme ?? settings?.extension?.theme ?? "dark",
        },
      };
      const { error: upErr } = await admin.from("streamers").update({ settings: updated }).eq("id", streamerId);
      if (upErr) throw upErr;
      return new Response(JSON.stringify({ ok: true, extension: updated.extension }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("twitch-ext-config error:", e);
    try { if (hasValidDsn) Sentry.captureException(e); } catch (_) {}
    return new Response(JSON.stringify({ error: String(e) }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
