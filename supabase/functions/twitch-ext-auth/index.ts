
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

function textToBytes(t: string) {
  return new TextEncoder().encode(t);
}

function tryBase64ToBytes(s: string): Uint8Array {
  try {
    // quick check: base64url or base64 characters only
    if (/^[A-Za-z0-9\-_+/=]+$/.test(s)) {
      // normalize possible base64url to base64
      const normalized = s.replace(/-/g, "+").replace(/_/g, "/");
      const bin = atob(normalized);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return bytes;
    }
  } catch {}
  return textToBytes(s);
}

async function verifyTwitchExtensionJWT(token: string, clientId: string, secretRaw: string) {
  const [h, p, s] = token.split(".");
  if (!h || !p || !s) throw new Error("Invalid JWT");

  const header = JSON.parse(new TextDecoder().decode(b64urlToBytes(h)));
  if (header.alg !== "HS256") throw new Error("Unsupported alg");

  const secretBytes = tryBase64ToBytes(secretRaw);
  const key = await crypto.subtle.importKey("raw", secretBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const toSign = new TextEncoder().encode(`${h}.${p}`);
  const sig = await crypto.subtle.sign("HMAC", key, toSign);
  const sigBytes = new Uint8Array(sig);
  const base64 = btoa(String.fromCharCode(...sigBytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  if (base64 !== s) throw new Error("Bad signature");

  const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(p)));
  if (!payload.exp || Date.now() / 1000 >= payload.exp) throw new Error("JWT expired");

  const expectedIss = `https://api.twitch.tv/extensions/${clientId}`;
  if (payload.iss !== expectedIss) throw new Error("Invalid iss");

  return payload;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const EXT_CLIENT_ID = Deno.env.get("TWITCH_EXTENSION_CLIENT_ID")!;
    const EXT_SECRET = Deno.env.get("TWITCH_EXTENSION_SECRET")!;
    const authz = req.headers.get("authorization") || "";
    const token = authz.startsWith("Bearer ") ? authz.slice(7) : "";

    if (!token) {
      return new Response(JSON.stringify({ error: "Missing Authorization Bearer <ext_jwt>" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const payload = await verifyTwitchExtensionJWT(token, EXT_CLIENT_ID, EXT_SECRET);
    const channelId = String(payload.channel_id || payload.channelId || "");
    const role = String(payload.role || "viewer");
    if (!channelId) throw new Error("Missing channel_id");

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    // Map channel -> connection -> user -> streamer
    const { data: conn } = await admin.from("twitch_connections").select("*").eq("broadcaster_id", channelId).maybeSingle();
    let streamerId: string | null = null;
    if (conn?.user_id) {
      const { data: streamer } = await admin.from("streamers").select("id").eq("user_id", conn.user_id).maybeSingle();
      streamerId = streamer?.id ?? null;
    }

    return new Response(JSON.stringify({
      ok: true,
      role,
      channel_id: channelId,
      opaque_user_id: payload.opaque_user_id ?? null,
      user_id: payload.user_id ?? null,
      streamer_id: streamerId,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("twitch-ext-auth error:", e);
    try { if (hasValidDsn) Sentry.captureException(e); } catch (_) {}
    return new Response(JSON.stringify({ error: String(e) }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
