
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
self.addEventListener("unhandledrejection", (e: any) => { try { if (hasValidDsn) Sentry.captureException(e?.reason ?? e); } catch (_) {} });
self.addEventListener("error", (e: any) => { try { if (hasValidDsn) Sentry.captureException((e as any)?.error ?? new Error(String((e as any)?.message || "Edge error"))); } catch (_) {} });

function normalizeType(t: string): "engagement" | "content" | "interaction" | "timing" {
  const v = (t || "").toLowerCase();
  if (["engagement", "content", "interaction", "timing"].includes(v)) return v as any;
  return "engagement";
}

function normalizePriority(p: string): "high" | "medium" | "low" {
  const v = (p || "").toLowerCase();
  if (["high", "medium", "low"].includes(v)) return v as any;
  return "medium";
}

const STOPWORDS = new Set(["the","a","an","and","or","but","if","then","this","that","to","for","of","in","on","at","it","is","are","was","were","be","with","you","i","we","they","he","she","them","us","me","my","your","our","their","rt","lol","omg","gg","brb","lmao","idk","imho","btw","http","https"]);
function topTerms(texts: string[], limit = 5): Array<{ term: string; count: number }> {
  const freq = new Map<string, number>();
  for (const t of texts) {
    for (const raw of (t || "").toLowerCase().split(/[^a-z0-9#]+/g)) {
      const w = raw.trim();
      if (!w || w.length < 2 || STOPWORDS.has(w)) continue;
      freq.set(w, (freq.get(w) || 0) + 1);
    }
  }
  return Array.from(freq.entries()).sort((a,b) => b[1]-a[1]).slice(0, limit).map(([term,count]) => ({ term, count }));
}

function normalizeTitleText(s: string): string {
  return (s || "").toLowerCase().replace(/\s+/g, " ").trim();
}

function safeJsonExtract(text: string): any {
  try { return JSON.parse(text); } catch {}
  const start = text.indexOf("[");
  const end = text.lastIndexOf("]");
  if (start !== -1 && end !== -1 && end > start) {
    try { return JSON.parse(text.substring(start, end + 1)); } catch {}
  }
  const s2 = text.indexOf("{");
  const e2 = text.lastIndexOf("}");
  if (s2 !== -1 && e2 !== -1 && e2 > s2) {
    try { return JSON.parse(text.substring(s2, e2 + 1)); } catch {}
  }
  return null;
}

serve(async (req) => {
  // CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
  const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
  if (!OPENAI_API_KEY) {
    console.error("OPENAI_API_KEY is not set");
    return new Response(JSON.stringify({ error: "openai_auth_error", message: "OPENAI_API_KEY not set" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }

  const authHeader = req.headers.get("Authorization") ?? "";
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  });

  try {
    const body = (await req.json().catch(() => ({}))) as { streamer_id?: string; limit?: number };

    // Verify user
    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const uid = userData.user.id;

    // Resolve streamer
    let streamerId = body.streamer_id || null;
    if (!streamerId) {
      const { data: s } = await supabase.from("streamers").select("id").eq("user_id", uid).maybeSingle();
      streamerId = s?.id ?? null;
    } else {
      const { data: s } = await supabase.from("streamers").select("id").eq("id", streamerId).eq("user_id", uid).maybeSingle();
      if (!s?.id) {
        return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
    }

    if (!streamerId) {
      return new Response(JSON.stringify({ error: "No streamer context" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Gather lightweight context (plus prior suggestions for dedupe/rate-limit)
    const [summaryRes, sentimentRes, rewardsRes, existingSugRes] = await Promise.all([
      supabase
        .from("analytics_stream_summaries")
        .select("messages_count, events_count, points_total, duration_seconds, last_event_at, started_at, ended_at")
        .eq("streamer_id", streamerId)
        .order("updated_at", { ascending: false })
        .limit(1),
      supabase
        .from("analytics_sentiment_agg")
        .select("avg_sentiment, msg_count, bucket_start")
        .eq("streamer_id", streamerId)
        .order("bucket_start", { ascending: false })
        .limit(12),
      supabase
        .from("rewards")
        .select("id, title, cost_points, is_active")
        .eq("streamer_id", streamerId)
        .order("created_at", { ascending: false })
        .limit(10),
      supabase
        .from("ai_suggestions")
        .select("title, created_at")
        .eq("streamer_id", streamerId)
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

    const summary = (summaryRes.data && summaryRes.data[0]) || null;
    const sentiments = sentimentRes.data || [];
    const rewards = rewardsRes.data || [];

    // Filter redemptions to only this streamer's rewards
    let redemptions: any[] = [];
    try {
      const rewardIds = (rewards as any[]).map((r: any) => r.id).filter(Boolean);
      if (rewardIds.length > 0) {
        const { data: rr } = await supabase
          .from("reward_redemptions")
          .select("id, created_at, reward_id")
          .in("reward_id", rewardIds)
          .order("created_at", { ascending: false })
          .limit(100);
        redemptions = rr || [];
      }
    } catch (_) {
      redemptions = [];
    }

    const existing = existingSugRes.data || [];

    // Basic rate limiting: max 2 generations per minute per streamer
    const cutoff = Date.now() - 60_000;
    const recentCount = existing.filter((r: any) => new Date(r.created_at).getTime() >= cutoff).length;
    if (recentCount >= 2) {
      return new Response(JSON.stringify({ error: "Too many requests. Please wait a minute before trying again." }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const existingTitles = new Set(
      existing
        .map((r: any) => normalizeTitleText(String(r.title || "")))
        .filter((t: string) => !!t)
    );

    // Resolve active stream and derive live chat context
    const { data: activeStream } = await supabase
      .from("streams")
      .select("id, title, category, started_at")
      .eq("streamer_id", streamerId)
      .eq("is_live", true)
      .order("started_at", { ascending: false })
      .maybeSingle();

    let chatTopics: Array<{ term: string; count: number }> = [];
    let chatExamples: string[] = [];
    let recentAvgSentiment = null as number | null;
    let chatCount = 0;
    if (activeStream?.id) {
      const sinceIso = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      const { data: chats } = await supabase
        .from("chat_messages")
        .select("message, sentiment_score, created_at")
        .eq("stream_id", activeStream.id)
        .gte("created_at", sinceIso)
        .order("created_at", { ascending: false })
        .limit(100);
      chatCount = (chats || []).length;
      const texts = (chats || []).map((m: any) => String(m.message || ""));
      chatTopics = topTerms(texts, 6);
      chatExamples = texts.slice(0, 5);
      const hasScores = (chats || []).filter((m: any) => typeof m.sentiment_score === 'number');
      if (hasScores.length > 0) {
        recentAvgSentiment = Math.round((hasScores.reduce((a: number, m: any) => a + Number(m.sentiment_score || 0.5), 0) / hasScores.length) * 1000) / 1000;
      }
    }

    const activeRewardsCount = (rewards as any[]).filter((r: any) => !!r.is_active).length;

    // Derive additional live metrics
    let redemptionsSinceStream = redemptions as any[];
    if (activeStream?.started_at) {
      const startTs = new Date(activeStream.started_at).getTime();
      redemptionsSinceStream = (redemptions as any[]).filter((r: any) => new Date(r.created_at).getTime() >= startTs);
    }
    const rewardTitleById = new Map<string, string>((rewards as any[]).map((r: any) => [r.id, r.title]));
    const counts = new Map<string, number>();
    for (const r of redemptionsSinceStream) counts.set(r.reward_id, (counts.get(r.reward_id) || 0) + 1);
    const top_redemptions = Array.from(counts.entries())
      .sort((a,b) => b[1]-a[1])
      .slice(0, 5)
      .map(([reward_id, count]) => ({ reward_id, title: rewardTitleById.get(reward_id) || reward_id, count }));

    const messages_per_min_m10 = Math.round(((chatCount / 10) * 100) ) / 100; // last 10 min average

    // Strict gating: require dynamic live signals (not just static config)
    const hasSignals = !!activeStream?.id && (
      chatCount >= 3 ||
      redemptionsSinceStream.length >= 1 ||
      (typeof recentAvgSentiment === 'number' && !Number.isNaN(recentAvgSentiment)) ||
      messages_per_min_m10 > 0
    );
    if (!hasSignals) {
      return new Response(null, { status: 204, headers: { ...corsHeaders } });
    }

    const context = {
      summary,
      sentiments,
      rewards,
      redemptions_since_stream: redemptionsSinceStream,
      top_redemptions,
      active_rewards_count: activeRewardsCount,
      existing_titles: Array.from(existingTitles),
      active_stream: activeStream || null,
      chat_topics: chatTopics,
      chat_examples: chatExamples,
      chat_count_m10: chatCount,
      messages_per_min_m10,
      recent_avg_sentiment_m10: recentAvgSentiment,
      now: new Date().toISOString(),
    };
    const systemPrompt = `You are an AI Engagement Assistant for a live streamer. Generate practical, high-impact suggestions grounded in the provided data.
- REQUIREMENTS: Each suggestion MUST include a signals array (e.g., ["chat_topics: 'boss'", "chat_count_m10=24"]) citing the specific data used. Do not invent signals.
- Output ONLY JSON (no markdown) as an array of objects with keys:
  { type (engagement|content|interaction|timing), title, description, priority (high|medium|low), action, confidence (0..1), signals (string[]) }.
- Make descriptions specific (mention a top chat_topics term if present) and time-relevant.
- Avoid duplicates.`;

    const userPrompt = `Data:\n${JSON.stringify(context)}\n\nGenerate 3-5 concrete suggestions.`;

    // Call OpenAI with retries + timeout
    const t0 = Date.now();
    let ai: any = null;
    let lastErrText = "";
    for (let attempt = 0; attempt < 3; attempt++) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 18000); // 18s safety timeout

      const resp = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          temperature: 0.1,
          top_p: 0.9,
          response_format: { type: "json_object" },
        }),
        signal: controller.signal,
      }).catch((e) => {
        lastErrText = `network_error:${String(e?.message || e)}`;
        return new Response(null, { status: 599, statusText: "Network Error" });
      }).finally(() => clearTimeout(timeout));

      if (resp.ok) {
        ai = await resp.json();
        break;
      } else {
        lastErrText = await resp.text().catch(() => resp.statusText || "Unknown error");
        // Map common OpenAI errors to clearer codes
        try {
          const parsedErr = JSON.parse(lastErrText);
          const code = parsedErr?.error?.code || parsedErr?.error?.type;
          const msg = parsedErr?.error?.message || "";
          if (resp.status === 401) {
            return new Response(JSON.stringify({ error: "openai_auth_error", details: msg }), {
              status: 500,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            });
          }
          if (resp.status === 404 || code === "model_not_found" || /model.*not.*found/i.test(msg)) {
            return new Response(JSON.stringify({ error: "openai_model_not_found", details: msg }), {
              status: 502,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            });
          }
          if (code === "insufficient_quota") {
            // Server-side graceful fallback: insert local suggestions and return 200
            const fallback = [
              {
                type: "engagement",
                title: "Start a quick viewer poll",
                description: "Aggressive rush vs Defensive hold vs Explore map vs Q&A",
                priority: "medium",
                action: "Start Poll",
                confidence: 0.5,
              },
              {
                type: "interaction",
                title: "Shout-out a top chatter",
                description: "Call out the most active chatter in the last 10 minutes and ask them a question.",
                priority: "low",
                action: "Shout Out",
                confidence: 0.5,
              },
            ];
            const seenLocal = new Set<string>();
            const uniqueNewLocal: any[] = [];
            for (const s of fallback) {
              const t = normalizeTitleText(String(s.title || ""));
              if (!t || existingTitles.has(t) || seenLocal.has(t)) continue;
              seenLocal.add(t);
              uniqueNewLocal.push(s);
            }
            if (uniqueNewLocal.length === 0) uniqueNewLocal.push(fallback[0]);
            const rowsLocal = uniqueNewLocal.map((s) => ({
              streamer_id: streamerId,
              stream_id: activeStream?.id ?? null,
              type: normalizeType(String(s.type || "engagement")),
              title: String(s.title || "Engagement suggestion"),
              description: String(s.description || ""),
              priority: normalizePriority(String(s.priority || "medium")),
              action: String(s.action || "Take Action"),
              confidence: Math.max(0, Math.min(1, Number(s.confidence ?? 0.5))),
              status: "active",
              metadata: { fallback: true, reason: "openai_insufficient_quota", signals: [] },
            }));
            const { data: insertedLocal, error: insErrLocal } = await supabase
              .from("ai_suggestions")
              .insert(rowsLocal)
              .select("id, type, title, description, priority, action, confidence, status, created_at");
            if (insErrLocal) {
              console.warn("Fallback insert failed", insErrLocal);
            } else {
              try {
                await supabase.from("engagement_events").insert({
                  user_id: uid,
                  streamer_id: streamerId,
                  type: "ai_generate_suggestions_fallback",
                  points_awarded: 0,
                  metadata: { reason: "openai_insufficient_quota" },
                });
              } catch (_e) {}
            }
            return new Response(JSON.stringify({ suggestions: insertedLocal ?? [], fallback: true, reason: "openai_insufficient_quota" }), {
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            });
          }
        } catch {}

        if (resp.status >= 500 && attempt < 2) {
          await new Promise((r) => setTimeout(r, (attempt + 1) * 300));
          continue;
        }
        console.error("OpenAI error:", resp.status, lastErrText);
        return new Response(JSON.stringify({ error: "OpenAI request failed", details: lastErrText }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
    }
    const latencyMs = Date.now() - t0;

    const content = ai?.choices?.[0]?.message?.content ?? "";
    let parsed: any = safeJsonExtract(content);
    let suggestionsArr: any[] = [];
    if (Array.isArray(parsed)) suggestionsArr = parsed;
    else if (parsed && Array.isArray(parsed.suggestions)) suggestionsArr = parsed.suggestions;

    if (!Array.isArray(suggestionsArr) || suggestionsArr.length === 0) {
      suggestionsArr = [
        {
          type: "engagement",
          title: "Start a quick viewer poll",
          description: "Launch a 60-second poll about the next in-game strategy to spark chat activity.",
          priority: "medium",
          action: "Start Poll",
          confidence: 0.6,
        },
      ];
    }

    // Dedupe against existing titles and within batch
    let dedupCount = 0;
    const seen = new Set<string>();
    const uniqueNew = [] as any[];
    for (const s of suggestionsArr) {
      const t = normalizeTitleText(String(s.title || ""));
      if (!t || existingTitles.has(t) || seen.has(t)) { dedupCount++; continue; }
      seen.add(t);
      uniqueNew.push(s);
    }

    const rows = uniqueNew.slice(0, 5).map((s) => ({
      streamer_id: streamerId,
      stream_id: activeStream?.id ?? null,
      type: normalizeType(String(s.type || "engagement")),
      title: String(s.title || "Engagement suggestion"),
      description: String(s.description || ""),
      priority: normalizePriority(String(s.priority || "medium")),
      action: String(s.action || "Take Action"),
      confidence: Math.max(0, Math.min(1, Number(s.confidence ?? 0.5))),
      status: "active",
      metadata: { signals: Array.isArray((s as any).signals) ? (s as any).signals : [] },
    }));

    const { data: inserted, error: insErr } = await supabase
      .from("ai_suggestions")
      .insert(rows)
      .select("id, type, title, description, priority, action, confidence, status, created_at");

    if (insErr) {
      console.error("Insert error", insErr);
      return new Response(JSON.stringify({ error: insErr.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Telemetry event (zero points, allowed by RLS)
    try {
      await supabase.from("engagement_events").insert({
        user_id: uid,
        streamer_id: streamerId,
        type: "ai_generate_suggestions",
        points_awarded: 0,
        metadata: {
          requested: uniqueNew.length,
          inserted: (inserted ?? []).length,
          deduped: dedupCount,
          model: "gpt-4o-mini",
          latency_ms: latencyMs,
        },
      });
    } catch (e) {
      console.warn("Telemetry insert failed", e);
    }

    return new Response(JSON.stringify({ suggestions: inserted }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("Function error", error);
    try { if (hasValidDsn) Sentry.captureException(error); } catch (_) {}
    return new Response(JSON.stringify({ error: error?.message || "Unexpected error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
