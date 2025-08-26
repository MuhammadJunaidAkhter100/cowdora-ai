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
  if (!tokenResp.ok) throw new Error(`Failed to refresh token: ${await tokenResp.text()}`);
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

function parseIrcMessage(line: string) {
  // Very basic IRC parser for Twitch
  const result: any = { raw: line };
  // Tags
  if (line.startsWith("@")) {
    const idx = line.indexOf(" ");
    const tagsStr = line.slice(1, idx);
    result.tags = Object.fromEntries(tagsStr.split(";").map((kv) => kv.split("=", 2)));
    line = line.slice(idx + 1);
  } else {
    result.tags = {};
  }
  // Prefix
  if (line.startsWith(":")) {
    const idx = line.indexOf(" ");
    result.prefix = line.slice(1, idx);
    line = line.slice(idx + 1);
  }
  const parts = line.split(" ");
  result.command = parts.shift();
  result.params = [] as string[];
  let trailing = "";
  let trailingIdx = parts.findIndex((p) => p.startsWith(":"));
  if (trailingIdx !== -1) {
    trailing = parts.slice(trailingIdx).join(" ").slice(1);
    result.params = parts.slice(0, trailingIdx);
  } else {
    result.params = parts;
  }
  result.trailing = trailing;
  return result;
}

async function getOrCreateViewerId(admin: any, provider: string, externalUserId: string, displayName?: string): Promise<string> {
  // Resolve an internal UUID for a Twitch chatter (not necessarily an auth user)
  try {
    // 1) Try existing mapping
    const { data: existing, error: mapErr } = await admin
      .from('external_identities')
      .select('user_id')
      .eq('provider', provider)
      .eq('external_user_id', externalUserId)
      .maybeSingle();
    if (mapErr) console.warn('external_identities lookup error', mapErr);
    if (existing?.user_id) return existing.user_id as string;

    // 2) Create a new synthetic user id and mapping
    const syntheticId = crypto.randomUUID();
    const { error: insertMapErr } = await admin.from('external_identities').insert({
      user_id: syntheticId,
      provider,
      external_user_id: externalUserId,
    });
    if (insertMapErr) {
      // Possible race condition; try lookup again
      const { data: again } = await admin
        .from('external_identities')
        .select('user_id')
        .eq('provider', provider)
        .eq('external_user_id', externalUserId)
        .maybeSingle();
      if (again?.user_id) return again.user_id as string;
      throw insertMapErr;
    }

    // 3) Ensure a viewers row exists (and keep display_name up to date)
    try {
      const { data: v } = await admin
        .from('viewers')
        .select('user_id, display_name')
        .eq('user_id', syntheticId)
        .maybeSingle();
      if (!v) {
        await admin.from('viewers').insert({ user_id: syntheticId, display_name: displayName || null });
      } else if (displayName && (!v.display_name || v.display_name !== displayName)) {
        await admin.from('viewers').update({ display_name: displayName }).eq('user_id', syntheticId);
      }
    } catch (e) {
      console.warn('viewers upsert warn', e);
    }

    // Optionally mirror into profiles for UI name resolution
    try {
      const { data: p } = await admin
        .from('profiles')
        .select('user_id, display_name')
        .eq('user_id', syntheticId)
        .maybeSingle();
      if (!p) {
        await admin.from('profiles').insert({ user_id: syntheticId, display_name: displayName || null, role: 'viewer' });
      } else if (displayName && (!p.display_name || p.display_name !== displayName)) {
        await admin.from('profiles').update({ display_name: displayName }).eq('user_id', syntheticId);
      }
    } catch (e) {
      console.warn('profiles upsert warn', e);
    }

    return syntheticId;
  } catch (e) {
    console.warn('getOrCreateViewerId error, falling back to synthetic', e);
    return crypto.randomUUID();
  }
}

serve(async (req) => {
  const upgrade = req.headers.get("upgrade") || "";
  if (upgrade.toLowerCase() !== "websocket") {
    if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
    return new Response("Expected WebSocket", { status: 400, headers: corsHeaders });
  }

  const { socket, response } = Deno.upgradeWebSocket(req);

  (async () => {
    try {
      const url = new URL(req.url);
      const accessToken = url.searchParams.get("access_token");
      if (!accessToken) throw new Error("Missing access_token");

      const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
      const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
      const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const TWITCH_CLIENT_ID = Deno.env.get("TWITCH_CLIENT_ID")!;
      const TWITCH_CLIENT_SECRET = Deno.env.get("TWITCH_CLIENT_SECRET")!;

      const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        global: { headers: { Authorization: `Bearer ${accessToken}` } },
      });
      const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

      const { data: userData, error: userErr } = await userClient.auth.getUser();
      if (userErr || !userData?.user) throw new Error("Unauthorized");
      const userId = userData.user.id;

      // Fetch twitch connection for this user
      const { data: conn, error: connErr } = await admin
        .from("twitch_connections")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();
      if (connErr || !conn) throw new Error("Twitch not connected");

      const fresh = await refreshTokenIfNeeded(admin, conn, TWITCH_CLIENT_ID, TWITCH_CLIENT_SECRET);

      // Resolve or create streamer and a live stream context for this connection
      let streamerId: string | null = null;
      {
        const { data: s, error: sErr } = await admin
          .from("streamers")
          .select("id")
          .eq("user_id", userId)
          .maybeSingle();
        if (sErr) throw sErr;
        if (!s?.id) {
          const { data: created, error: cErr } = await admin
            .from("streamers")
            .insert({ user_id: userId, settings: {} })
            .select("id")
            .maybeSingle();
          if (cErr) throw cErr;
          streamerId = created!.id as string;
        } else {
          streamerId = s.id as string;
        }
      }

      let streamId: string | null = null;
      let streamStartMs: number | null = null;
      {
        const { data: st, error: stErr } = await admin
          .from("streams")
          .select("id, started_at")
          .eq("streamer_id", streamerId)
          .eq("is_live", true)
          .order("started_at", { ascending: false })
          .maybeSingle();
        if (stErr) {
          // not fatal
          console.warn("streams query error", stErr);
        }
        if (!st?.id) {
          const { data: created, error: cErr } = await admin
            .from("streams")
            .insert({ streamer_id: streamerId, is_live: true, title: "Live" })
            .select("id, started_at")
            .maybeSingle();
          if (cErr) console.warn("stream insert error", cErr);
          streamId = created?.id ?? null;
          streamStartMs = created?.started_at ? new Date(created.started_at as string).getTime() : Date.now();
        } else {
          streamId = st.id as string;
          streamStartMs = st.started_at ? new Date(st.started_at as string).getTime() : Date.now();
        }
      }

      // Sentiment rolling window state
      const scoresWindow: Array<{ t: number; s: number }> = [];
      const msgWindow: number[] = [];
      const musicHitsWindow: number[] = [];
      let lastWindowAvg = 0;
      let lastPollSuggestionTs = 0;
      let lastMusicSuggestionTs = 0;
      let lastBreakSuggestionTs = 0;

      // Twitch IRC connection
      const twitchWS = new WebSocket("wss://irc-ws.chat.twitch.tv:443");

      const sendClient = (obj: any) => {
        try { socket.send(JSON.stringify(obj)); } catch (_) {}
      };

      twitchWS.onopen = () => {
        sendClient({ type: "status", message: "twitch_connected" });
        twitchWS.send("CAP REQ :twitch.tv/tags twitch.tv/commands twitch.tv/membership\r\n");
        twitchWS.send(`PASS oauth:${fresh.access_token}\r\n`);
        twitchWS.send(`NICK ${fresh.login || fresh.display_name || "justinfan12345"}\r\n`);
        const channel = (fresh.login || "").toLowerCase();
        twitchWS.send(`JOIN #${channel}\r\n`);
      };

      twitchWS.onmessage = (ev) => {
        const data = String(ev.data);
        for (const line of data.split("\r\n")) {
          if (!line) continue;
          if (line.startsWith("PING ")) {
            twitchWS.send(line.replace("PING", "PONG") + "\r\n");
            continue;
          }
          const msg = parseIrcMessage(line);
          if (msg.command === "PRIVMSG") {
            const username = msg.tags["display-name"] || (msg.prefix?.split("!")[0]) || "unknown";
            const channel = (msg.params?.[0] || "").replace("#", "");
            const badgesRaw = msg.tags["badges"] || "";
            const badges = badgesRaw ? badgesRaw.split(",").map((b: string) => b.split("/", 1)[0]) : [];
            const messageText = msg.trailing || "";
            const messageId = msg.tags["id"] || crypto.getRandomValues(new Uint32Array(1))[0].toString(16);
            const now = Date.now();

            // Send immediately to UI
            sendClient({
              type: "chat.message",
              id: messageId,
              channel,
              username,
              message: messageText,
              badges,
              ts: now,
            });

            // Background: analyze sentiment and persist
            (async () => {
              try {
                const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
                let label: string = "neutral";
                let score: number = 0.5;
                let confidence: number = 0.6;

                if (OPENAI_API_KEY && messageText.trim().length > 1) {
                  const controller = new AbortController();
                  const timeout = setTimeout(() => controller.abort(), 2500);
                  try {
                    const res = await fetch("https://api.openai.com/v1/chat/completions", {
                      method: "POST",
                      headers: {
                        "Authorization": `Bearer ${OPENAI_API_KEY}`,
                        "Content-Type": "application/json",
                      },
                      body: JSON.stringify({
                        model: "gpt-4o-mini",
                        response_format: { type: "json_object" },
                        messages: [
                          { role: "system", content: "Classify Twitch chat message sentiment. Return JSON: {label: 'positive'|'neutral'|'negative', score: number in [0,1] where 1 is very positive, confidence: number in [0,1]}. No extra text." },
                          { role: "user", content: messageText }
                        ],
                        temperature: 0.2,
                        max_tokens: 50,
                      }),
                      signal: controller.signal,
                    });
                    if (res.ok) {
                      const j = await res.json();
                      const text = j.choices?.[0]?.message?.content || "{}";
                      try {
                        const parsed = JSON.parse(text);
                        if (typeof parsed.label === "string") label = String(parsed.label).toLowerCase();
                        if (typeof parsed.score === "number") score = Math.max(0, Math.min(1, parsed.score));
                        if (typeof parsed.confidence === "number") confidence = Math.max(0, Math.min(1, parsed.confidence));
                      } catch (_) { /* ignore */ }
                    } else {
                      console.warn("OpenAI sentiment error", await res.text());
                    }
                  } catch (err) {
                    console.warn("OpenAI sentiment timeout/error", String(err));
                  } finally {
                    clearTimeout(timeout);
                  }
                }

                // Persist to DB (best-effort)
                try {
                  if (streamId) {
                    // Map Twitch chatter to a stable internal UUID
                    const twitchUserIdTag = msg.tags["user-id"] || (msg.prefix?.split("!")[0]) || username.toLowerCase();
                    const viewerUserId = await getOrCreateViewerId(admin, 'twitch', String(twitchUserIdTag), username);

                    await admin.from("chat_messages").insert({
                      user_id: viewerUserId,
                      stream_id: streamId,
                      message: messageText,
                      username,
                      sentiment_score: score,
                      sentiment_label: label,
                      sentiment_confidence: confidence,
                    });
                  }
                } catch (e) {
                  console.warn("chat_messages insert failed", e);
                }

                // Send enriched analysis to UI
                sendClient({
                  type: "chat.message.analysis",
                  id: messageId,
                  sentiment_label: label,
                  sentiment_score: score,
                  sentiment_confidence: confidence,
                });

                // Update rolling window and emit suggestions
                scoresWindow.push({ t: now, s: score });
                const cutoff = now - 60_000;
                while (scoresWindow.length && scoresWindow[0].t < cutoff) scoresWindow.shift();
                const curAvg = scoresWindow.length ? (scoresWindow.reduce((a, b) => a + b.s, 0) / scoresWindow.length) : 0.5;
                if (lastWindowAvg > 0) {
                  const drop = curAvg < lastWindowAvg * 0.8;
                  const spike = curAvg > lastWindowAvg * 1.3;
                  if (drop || spike) {
                    const kind = drop ? "drop" : "spike";
                    const title = drop ? "Sentiment Dip Detected" : "Sentiment Spike Detected";
                    const description = drop
                      ? "Sentiment dropped. Try acknowledging chat and ask a question to re-engage."
                      : "Sentiment spiked! Consider leaning into what caused the hype (highlight, recap).";
                    const priority = drop ? "high" : "medium";
                    const action = drop ? "Address Chat" : "Lean In";
                    const conf = Math.min(1, Math.abs(curAvg - lastWindowAvg));

                    let suggestionId: string | undefined;
                    try {
                      const insertPayload = {
                        streamer_id: streamerId,
                        stream_id: streamId,
                        type: "engagement",
                        title,
                        description,
                        priority,
                        action,
                        confidence: conf,
                        metadata: { prev: lastWindowAvg, cur: curAvg, window_ms: 60000, kind },
                        status: "active",
                      };
                      const { data: ins, error: insErr } = await admin
                        .from("ai_suggestions")
                        .insert(insertPayload)
                        .select("id")
                        .maybeSingle();
                      if (!insErr) suggestionId = (ins as any)?.id;
                      else console.warn("ai_suggestions insert error", insErr);
                    } catch (e) {
                      console.warn("ai_suggestions insert failed", e);
                    }

                    sendClient({
                      type: "ai.suggestion",
                      id: suggestionId,
                      kind,
                      prev: lastWindowAvg,
                      cur: curAvg,
                      confidence: conf,
                      text: description,
                      title,
                      priority,
                      action,
                    });
                  }
                }
                lastWindowAvg = curAvg;

                // Engagement spike detection (messages/min)
                msgWindow.push(now);
                while (msgWindow.length && msgWindow[0] < now - 60_000) msgWindow.shift();
                const mpm = msgWindow.length; // messages per minute (approx)
                if (mpm >= 25 && curAvg >= 0.6 && now - lastPollSuggestionTs > 120_000) {
                  const title = "Poll Opportunity";
                  const description = "High engagement detected! Perfect time to launch a poll about your next game choice.";
                  const priority = "medium";
                  const action = "Create Poll";
                  const conf = Math.min(1, (mpm - 24) / 20);
                  let suggestionId: string | undefined;
                  try {
                    const { data: ins, error: insErr } = await admin
                      .from("ai_suggestions")
                      .insert({ streamer_id: streamerId, stream_id: streamId, type: "interaction", title, description, priority, action, confidence: conf, metadata: { mpm, curAvg }, status: "active" })
                      .select("id")
                      .maybeSingle();
                    if (!insErr) suggestionId = (ins as any)?.id;
                  } catch (e) { console.warn("ai_suggestions insert error (poll)", e); }
                  sendClient({ type: "ai.suggestion", id: suggestionId, kind: "engagement_spike", title, text: description, priority, action, confidence: conf });
                  lastPollSuggestionTs = now;
                }

                // Music request spike detection
                const musicRegex = /(music|song|playlist|background music|soundtrack|what song)/i;
                if (musicRegex.test(messageText)) {
                  musicHitsWindow.push(now);
                }
                while (musicHitsWindow.length && musicHitsWindow[0] < now - 120_000) musicHitsWindow.shift();
                if (musicHitsWindow.length >= 5 && now - lastMusicSuggestionTs > 300_000) {
                  const title = "Music Request Spike";
                  const description = "Multiple viewers are asking about your background music. Consider sharing your playlist!";
                  const priority = "low";
                  const action = "Share Playlist";
                  const conf = Math.min(1, musicHitsWindow.length / 10);
                  let suggestionId: string | undefined;
                  try {
                    const { data: ins, error: insErr } = await admin
                      .from("ai_suggestions")
                      .insert({ streamer_id: streamerId, stream_id: streamId, type: "content", title, description, priority, action, confidence: conf, metadata: { hits_2m: musicHitsWindow.length }, status: "active" })
                      .select("id")
                      .maybeSingle();
                    if (!insErr) suggestionId = (ins as any)?.id;
                  } catch (e) { console.warn("ai_suggestions insert error (music)", e); }
                  sendClient({ type: "ai.suggestion", id: suggestionId, kind: "music_spike", title, text: description, priority, action, confidence: conf });
                  lastMusicSuggestionTs = now;
                }

                // Break suggestion after ~2.5 hours
                if (streamStartMs && (now - streamStartMs) > 150 * 60_000 && now - lastBreakSuggestionTs > 1_800_000) {
                  const title = "Break Suggestion";
                  const description = "You've been streaming for a while. Viewer retention improves after short breaks.";
                  const priority = "medium";
                  const action = "Schedule Break";
                  const conf = 0.85;
                  let suggestionId: string | undefined;
                  try {
                    const { data: ins, error: insErr } = await admin
                      .from("ai_suggestions")
                      .insert({ streamer_id: streamerId, stream_id: streamId, type: "timing", title, description, priority, action, confidence: conf, metadata: { started_at: streamStartMs }, status: "active" })
                      .select("id")
                      .maybeSingle();
                    if (!insErr) suggestionId = (ins as any)?.id;
                  } catch (e) { console.warn("ai_suggestions insert error (break)", e); }
                  sendClient({ type: "ai.suggestion", id: suggestionId, kind: "break", title, text: description, priority, action, confidence: conf });
                  lastBreakSuggestionTs = now;
                }
              } catch (e) {
                console.warn("sentiment pipeline error", e);
              }
            })();
          } else {
            // Forward some notable events
            if (msg.command === "NOTICE" || msg.command === "JOIN" || msg.command === "PART") {
              sendClient({ type: "irc.event", command: msg.command, raw: msg.raw });
            }
          }
        }
      };

      twitchWS.onerror = (e) => {
        sendClient({ type: "error", message: "twitch_ws_error", detail: String(e) });
      };

      twitchWS.onclose = () => {
        sendClient({ type: "status", message: "twitch_disconnected" });
        try { socket.close(); } catch (_) {}
      };

      socket.onmessage = (ev) => {
        // Optional: send messages to chat (requires chat:edit)
        try {
          const m = JSON.parse(ev.data as string);
          if (m?.type === "chat.send" && typeof m.message === "string") {
            const channel = (fresh.login || "").toLowerCase();
            twitchWS.send(`PRIVMSG #${channel} :${m.message}\r\n`);
          }
        } catch (_) {}
      };

      socket.onclose = () => {
        try { twitchWS.close(); } catch (_) {}
      };

    } catch (e) {
      try { socket.send(JSON.stringify({ type: "error", message: String(e) })); } catch (_) {}
      try { socket.close(); } catch (_) {}
    }
  })();

  return response;
});
