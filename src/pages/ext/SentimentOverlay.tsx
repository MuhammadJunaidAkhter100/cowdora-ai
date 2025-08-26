import React, { useEffect, useMemo, useRef, useState } from "react";
import { Helmet } from "react-helmet-async";
import { supabase } from "@/integrations/supabase/client";
import PollOverlayBar from "@/components/polls/PollOverlayBar";
import { useAdaptivePolling } from "@/hooks/useAdaptivePolling";
import SkipLink from "@/components/accessibility/SkipLink";
import { clamp, sentimentToColor, sentimentEmoji } from "./sentiment-utils";

const SentimentOverlay: React.FC = () => {
  const [isExt, setIsExt] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [score, setScore] = useState<number | null>(null);
  const visibleRef = useRef(true);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [extCfg, setExtCfg] = useState<{ showLeaderboard: boolean; showSentiment: boolean; theme: 'light' | 'dark' }>({ showLeaderboard: true, showSentiment: true, theme: 'dark' });
  const [streamerId, setStreamerId] = useState<string | null>(null);

  useEffect(() => {
    const ext = (window as any)?.Twitch?.ext;
    if (!ext) return;
    setIsExt(true);
    try {
      ext.onAuthorized((auth: any) => {
        if (auth?.token) setToken(auth.token);
      });
      ext.onVisibilityChanged((vis: boolean) => {
        visibleRef.current = vis;
      });
      ext.onContext((ctx: any) => {
        // Respect light/dark if needed (streamer configurable). We could add classes here.
        if (ctx?.theme) {
          document.documentElement.setAttribute("data-theme", ctx.theme);
        }
      });
    } catch {}
  }, []);

  // Ensure overlay is non-focusable across browsers by setting the inert attribute
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    try {
      el.setAttribute('inert', '');
    } catch {}
    return () => {
      try { el.removeAttribute('inert'); } catch {}
    };
  }, []);

  const { intervalMs } = useAdaptivePolling(5000, 20000);
  useEffect(() => {
    if (!token) return;
    let timer: number | undefined;
    const isFetchingRef = { current: false } as { current: boolean };
    const tick = async () => {
      if (!visibleRef.current || isFetchingRef.current) return; // avoid work when hidden/overlapping
      isFetchingRef.current = true;
      try {
        const { data, error } = await supabase.functions.invoke("twitch-ext-sentiment", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!error && data) {
          const s = Number((data as any).avg_sentiment_1h ?? (data as any).avg_sentiment ?? (data as any).average ?? (data as any).avg ?? 0);
          setScore(clamp(s));
        }
      } finally {
        isFetchingRef.current = false;
      }
    };
    tick();
    timer = window.setInterval(tick, intervalMs);
    return () => { if (timer) window.clearInterval(timer); };
  }, [token, intervalMs]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    const loadState = async () => {
      try {
        const { data, error } = await supabase.functions.invoke('twitch-ext-state', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!error && data && !cancelled) {
          const ext = (data as any)?.extension;
          if (ext) {
            setExtCfg({
              showLeaderboard: Boolean(ext.showLeaderboard ?? true),
              showSentiment: Boolean(ext.showSentiment ?? true),
              theme: ext.theme === 'light' ? 'light' : 'dark',
            });
            if (ext.theme) {
              document.documentElement.setAttribute('data-theme', ext.theme);
            }
          }
          const st = (data as any)?.streamer;
          if (st?.id) setStreamerId(String(st.id));
        }
      } catch {}
    };
    loadState();
    const id = window.setInterval(loadState, 30000);
    return () => { cancelled = true; window.clearInterval(id); };
  }, [token]);

  const label = useMemo(() => sentimentEmoji(score), [score]);

  return (
    <>
      <Helmet>
        <title>Twitch Sentiment Overlay | Crowdora</title>
        <meta name="description" content="Live chat sentiment overlay for Twitch streams." />
        <meta name="robots" content="noindex, nofollow" />
        <link rel="canonical" href={typeof window !== 'undefined' ? `${window.location.origin}/ext/overlay` : '/ext/overlay'} />
      </Helmet>
      <SkipLink />
      <h1 className="sr-only">Twitch Sentiment Overlay</h1>
      <div id="main-content" role="main" aria-label="Twitch Sentiment Overlay" ref={containerRef} className="w-full h-full flex items-center justify-center bg-transparent select-none pointer-events-none">
        <div className="flex flex-col items-stretch gap-2">
          {extCfg.showSentiment && (
            <div className="px-4 py-2 rounded-xl border border-border/40 bg-background/70 backdrop-blur-md shadow-lg">
              <div
                className={`text-2xl font-semibold leading-none text-center ${sentimentToColor(score ?? 0)}`}
                role="status"
                aria-live="polite"
                aria-atomic="true"
                aria-label={`Current chat sentiment ${score != null ? ((score > 0 ? '+' : '') + (score).toFixed(2)) : 'unknown'}`}
              >
                {label} {score != null ? (score > 0 ? "+" : "") + (score).toFixed(2) : ""}
              </div>
              {!isExt && (
                <div className="mt-1 text-xs text-muted-foreground text-center">Waiting for Twitch Extension…</div>
              )}
            </div>
          )}
            <div aria-hidden="true">
              <PollOverlayBar streamerId={streamerId ?? undefined} />
            </div>
        </div>
      </div>
    </>
  );
};

export default SentimentOverlay;
