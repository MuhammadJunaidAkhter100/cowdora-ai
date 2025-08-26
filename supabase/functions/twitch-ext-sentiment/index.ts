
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

    // Rate limit sentiment calls per channel (12 per 60s)
    const rlKey = `sent:${channelId}`;
    if (!rateLimit(rlKey, 12, 60000)) {
      return new Response(JSON.stringify({ error: "rate_limited" }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json", "Retry-After": "60" },
      });
    }

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data: conn } = await admin.from("twitch_connections").select("*").eq("broadcaster_id", channelId).maybeSingle();
    if (!conn?.user_id) throw new Error("No linked broadcaster");
    const { data: streamer } = await admin.from("streamers").select("id").eq("user_id", conn.user_id).maybeSingle();
    const streamerId = streamer?.id as string | undefined;
    if (!streamerId) throw new Error("No streamer row");

    // Recent hour sentiment average weighted by msg_count
    const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { data: rows } = await admin
      .from("analytics_sentiment_agg")
      .select("avg_sentiment, msg_count, bucket_start")
      .eq("streamer_id", streamerId)
      .gte("bucket_start", since)
      .order("bucket_start", { ascending: true });

    let avg = null as number | null;
    if (rows && rows.length > 0) {
      const totals = rows.reduce((acc, r: any) => {
        const m = Number(r.msg_count || 0);
        const a = Number(r.avg_sentiment || 0);
        acc.w += m;
        acc.s += a * m;
        return acc;
      }, { w: 0, s: 0 });
      avg = totals.w > 0 ? Math.round((totals.s / totals.w) * 1000) / 1000 : null;
    }

    return new Response(JSON.stringify({ ok: true, streamer_id: streamerId, avg_sentiment_1h: avg }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("twitch-ext-sentiment error:", e);
    try { Sentry.captureException(e); } catch (_) {}
    return new Response(JSON.stringify({ error: String(e) }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
