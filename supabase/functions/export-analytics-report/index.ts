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

// rate limit per user: 1 per 60s
const rl = new Map<string, number>();

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { start, end } = await req.json();
    if (!start || !end) {
      return new Response(JSON.stringify({ error: "Missing start or end" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("Authorization") ?? "";

    // Client as the user (RLS for discovering their streamer)
    const supabaseUser = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    // Admin client for storage and inserts
    const supabaseAdmin = createClient(supabaseUrl, serviceKey);

    // Resolve current user and streamer
    const { data: userRes, error: userErr } = await supabaseUser.auth.getUser();
    if (userErr || !userRes?.user?.id) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const uid = userRes.user.id as string;

    // rate limit check
    const now = Date.now();
    const last = rl.get(uid) || 0;
    if (now - last < 60_000) {
      return new Response(JSON.stringify({ error: "rate_limited" }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json", "Retry-After": "60" } });
    }
    rl.set(uid, now);

    const { data: streamer, error: sErr } = await supabaseUser
      .from("streamers")
      .select("id")
      .eq("user_id", uid)
      .maybeSingle();

    if (sErr || !streamer?.id) {
      return new Response(JSON.stringify({ error: "Streamer not found" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const streamerId = streamer.id as string;

    // Fetch sentiment aggregates (hourly)
    const { data: sentiment, error: sentErr } = await supabaseUser
      .from("analytics_sentiment_agg")
      .select("bucket_start, avg_sentiment, msg_count")
      .eq("streamer_id", streamerId)
      .eq("granularity", "hour")
      .gte("bucket_start", `${start}T00:00:00Z`)
      .lte("bucket_start", `${end}T23:59:59Z`)
      .order("bucket_start", { ascending: true });

    if (sentErr) throw sentErr;

    // Fetch retention (daily)
    const { data: retention, error: retErr } = await supabaseUser
      .from("analytics_viewer_retention")
      .select("bucket_date, dau, returning_7d")
      .eq("streamer_id", streamerId)
      .gte("bucket_date", start)
      .lte("bucket_date", end)
      .order("bucket_date", { ascending: true });

    if (retErr) throw retErr;

    // Build CSV
    let csv = "Sentiment (hourly)\n";
    csv += "bucket_start,avg_sentiment,msg_count\n";
    for (const r of sentiment ?? []) {
      csv += `${new Date(r.bucket_start).toISOString()},${Number(r.avg_sentiment ?? 0)},${Number(r.msg_count ?? 0)}\n`;
    }
    csv += "\nViewer Retention (daily)\n";
    csv += "bucket_date,dau,returning_7d,retention_pct\n";
    for (const r of retention ?? []) {
      const dau = Number(r.dau ?? 0);
      const returning = Number(r.returning_7d ?? 0);
      const pct = dau ? ((returning / dau) * 100).toFixed(1) : "0.0";
      csv += `${r.bucket_date},${dau},${returning},${pct}\n`;
    }

    const fileName = `report-${new Date().toISOString().replace(/[:.]/g, '-')}.csv`;
    const path = `reports/${streamerId}/${fileName}`;

    // Upload CSV
    const { error: upErr } = await supabaseAdmin.storage
      .from("reports")
      .upload(path, new Blob([csv], { type: "text/csv" }), {
        contentType: "text/csv",
        upsert: true,
      });
    if (upErr) throw upErr;

    // Insert log
    const { error: insErr } = await supabaseAdmin
      .from("insights_reports")
      .insert({
        streamer_id: streamerId,
        title: "Analytics Report",
        period_start: start,
        period_end: end,
        storage_path: path,
      });
    if (insErr) throw insErr;

    // Signed URL
    const { data: signed, error: signErr } = await supabaseAdmin.storage
      .from("reports")
      .createSignedUrl(path, 60 * 60); // 1 hour
    if (signErr) throw signErr;

    return new Response(JSON.stringify({ url: signed.signedUrl, path }), {
      headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  } catch (e: any) {
    console.error("export-analytics-report error", e);
    try { Sentry.captureException(e); } catch (_) {}
    return new Response(JSON.stringify({ error: e?.message || String(e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});