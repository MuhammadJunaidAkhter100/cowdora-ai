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
function tryBase64ToBytes(s: string): Uint8Array {
  try {
    if (/^[A-Za-z0-9\-_/+=]+$/.test(s)) {
      const normalized = s.replace(/-/g, "+").replace(/_/g, "/");
      const bin = atob(normalized);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return bytes;
    }
  } catch {}
  return new TextEncoder().encode(s);
}
async function verifyExtJWT(token: string, clientId: string, secretRaw: string) {
  const [h, p, s] = token.split(".");
  if (!h || !p || !s) throw new Error("Invalid JWT");
  const header = JSON.parse(new TextDecoder().decode(b64urlToBytes(h)));
  if (header.alg !== "HS256") throw new Error("Unsupported alg");
  const key = await crypto.subtle.importKey("raw", tryBase64ToBytes(secretRaw), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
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
  const hash = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(input));
  const bytes = new Uint8Array(hash).slice(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50; // version 5
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant
  const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const buckets = new Map<string, { c: number; t: number }>();
function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const e = buckets.get(key);
  if (!e || now - e.t > windowMs) {
    buckets.set(key, { c: 1, t: now });
    return true;
  }
  if (e.c < max) {
    e.c++;
    return true;
  }
  return false;
}

serve(async (req) => {
  // CORS preflight
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    if (req.method !== "POST")
      return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const EXT_CLIENT_ID = Deno.env.get("TWITCH_EXTENSION_CLIENT_ID")!;
    const EXT_SECRET = Deno.env.get("TWITCH_EXTENSION_SECRET")!;

    const authz = req.headers.get("authorization") || "";
    const token = authz.startsWith("Bearer ") ? authz.slice(7) : "";
    if (!token) return new Response(JSON.stringify({ error: "Missing extension JWT" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const payload = await verifyExtJWT(token, EXT_CLIENT_ID, EXT_SECRET);
    const channelId = String(payload.channel_id || "");
    const opaque = String(payload.opaque_user_id || payload.user_id || "anon");
    if (!channelId) throw new Error("Missing channel_id");

    // Rate limit votes per viewer (3 per 5s)
    const rlKey = `vote:${channelId}:${opaque}`;
    if (!rateLimit(rlKey, 3, 5000)) {
      return new Response(JSON.stringify({ error: "rate_limited" }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json", "Retry-After": "5" },
      });
    }

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Map channel -> streamer
    const { data: conn } = await admin.from("twitch_connections").select("*").eq("broadcaster_id", channelId).maybeSingle();
    if (!conn?.user_id) throw new Error("No linked broadcaster");
    const { data: streamer } = await admin.from("streamers").select("id").eq("user_id", conn.user_id).maybeSingle();
    const streamerId = streamer?.id as string | undefined;
    if (!streamerId) throw new Error("No streamer row");

    const body = await req.json().catch(() => ({}));
    const choice = String(body.choice || "").trim();
    if (!choice) return new Response(JSON.stringify({ error: "Missing choice" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    // Find active poll
    const { data: poll } = await admin
      .from("polls")
      .select("id, stream_id, is_active, options")
      .eq("streamer_id", streamerId)
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .maybeSingle();

    if (!poll?.id) return new Response(JSON.stringify({ error: "No active poll" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    // normalize choice to a key if options are objects/strings
    let normalizedChoice = choice;
    try {
      const opts = Array.isArray(poll.options) ? poll.options : [];
      const idx = opts.findIndex((o: any) => (typeof o === 'string' ? o : o?.text) === choice);
      if (idx >= 0) normalizedChoice = String(idx);
    } catch {}

    // Derive deterministic viewer uuid from Twitch opaque id
    const viewerId = await uuidFromString(`twitch:ext:${channelId}:${opaque}`);

    // Check if already voted to avoid duplicates
    const { data: existingVote } = await admin
      .from("poll_votes")
      .select("id")
      .eq("poll_id", poll.id)
      .eq("user_id", viewerId)
      .maybeSingle();

    if (existingVote) {
      return new Response(JSON.stringify({ ok: false, reason: "already_voted" }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Insert vote
    const { error: voteErr } = await admin.from("poll_votes").insert({ poll_id: poll.id, user_id: viewerId, choice: normalizedChoice });
    if (voteErr) throw new Error(`insert vote failed: ${voteErr.message}`);

    // Log engagement and update viewer points atomically-ish
    await admin.from("engagement_events").insert({
      user_id: viewerId,
      streamer_id: streamerId,
      stream_id: poll.stream_id,
      type: "poll_vote",
      points_awarded: 5,
      metadata: { poll_id: poll.id, choice: normalizedChoice, source: 'twitch_extension' },
    });

    // Ensure viewer row exists and bump points
    const { data: vrow } = await admin.from("viewers").select("loyalty_points").eq("user_id", viewerId).maybeSingle();
    const current = Number(vrow?.loyalty_points || 0);
    await admin.from("viewers").upsert({ user_id: viewerId, loyalty_points: current + 5 });

    return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("twitch-ext-vote error:", e);
    try { Sentry.captureException(e); } catch (_) {}
    return new Response(JSON.stringify({ error: String(e) }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});