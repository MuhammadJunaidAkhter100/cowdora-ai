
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
async function verify(token: string, clientId: string, secret: string) {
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

async function uuidFromString(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-1', data));
  // Set version (5) and variant (RFC 4122)
  hash[6] = (hash[6] & 0x0f) | 0x50;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = Array.from(hash.slice(0, 16)).map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.substring(0,8)}-${hex.substring(8,12)}-${hex.substring(12,16)}-${hex.substring(16,20)}-${hex.substring(20,32)}`;
}

const buckets = new Map<string, { c: number; t: number }>();
function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const e = buckets.get(key);
  if (!e || now - e.t > windowMs) { buckets.set(key, { c: 1, t: now }); return true; }
  if (e.c < max) { e.c++; return true; }
  return false;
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
    if (!token) return new Response(JSON.stringify({ error: "Missing extension JWT" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const payload = await verify(token, EXT_CLIENT_ID, EXT_SECRET);
    const channelId = String(payload.channel_id || "");
    if (!channelId) throw new Error("Missing channel_id");

    // Rate limit state calls per channel (10 per 10s)
    const rlKey = `state:${channelId}`;
    if (!rateLimit(rlKey, 10, 10000)) {
      return new Response(JSON.stringify({ error: "rate_limited" }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json", "Retry-After": "10" },
      });
    }

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data: conn } = await admin.from("twitch_connections").select("*").eq("broadcaster_id", channelId).maybeSingle();
    if (!conn?.user_id) throw new Error("No linked broadcaster");
    const { data: streamer } = await admin.from("streamers").select("id,settings").eq("user_id", conn.user_id).maybeSingle();
    const streamerId = streamer?.id as string | undefined;
    if (!streamerId) throw new Error("No streamer row");

    // Resolve viewer points from opaque extension user id, if present
    let viewer: { user_id: string; loyalty_points: number; display_name: string | null } | null = null;
    try {
      const opaque = String((payload as any).user_id || "");
      if (opaque) {
        const viewer_id = await uuidFromString(`ext:${opaque}`);
        const { data: v } = await admin
          .from('viewers')
          .select('loyalty_points, display_name')
          .eq('user_id', viewer_id)
          .maybeSingle();
        viewer = { user_id: viewer_id, loyalty_points: Number(v?.loyalty_points || 0), display_name: v?.display_name ?? null };
      }
    } catch (_) { /* ignore viewer resolution errors */ }


    // Active stream status
    const { data: live } = await admin
      .from("streams")
      .select("id, title, started_at")
      .eq("streamer_id", streamerId)
      .eq("is_live", true)
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    // Active poll
    const { data: poll } = await admin
      .from("polls")
      .select("id, question, options, results, is_active, created_at")
      .eq("streamer_id", streamerId)
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    // Leaderboard (active stream)
    let leaderboard: Array<{ user_id: string; points: number; name: string }> = [];
    try {
      const { data: lb } = await admin.rpc("get_public_leaderboard_for_active_stream", { p_streamer_id: streamerId, p_limit: 10 });
      leaderboard = (lb as any[])?.map((r) => ({ user_id: r.user_id, points: Number(r.points || 0), name: r.name })) ?? [];
    } catch (e) {
      console.warn("Leaderboard rpc failed", e);
    }

    // Extension settings (subset)
    const settings = (streamer?.settings as any) || {};
    const extCfg = settings.extension || { showLeaderboard: true, showSentiment: true, theme: "dark" };

    return new Response(JSON.stringify({
      ok: true,
      channel_id: channelId,
      streamer_id: streamerId,
      is_live: Boolean(live),
      stream_id: live?.id ?? null,
      poll: poll ?? null,
      leaderboard,
      extension: extCfg,
      viewer,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("twitch-ext-state error:", e);
    try { Sentry.captureException(e); } catch (_) {}
    return new Response(JSON.stringify({ error: String(e) }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
