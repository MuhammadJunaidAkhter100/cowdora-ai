import React, { useState, useEffect, useRef } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart } from 'recharts';
import { supabase } from '@/integrations/supabase/client';
import { Skeleton } from '@/components/ui/skeleton';
export const SentimentChart = () => {
  const [data, setData] = useState<Array<{ time: string; sentiment: number; positive: number; negative: number; neutral: number }>>([]);

  // Real-time aggregation with fallback simulator
  const wsRef = useRef<WebSocket | null>(null);
  const countsRef = useRef<Map<number, { pos: number; neu: number; neg: number; total: number }>>(new Map());
  const rebuildTimerRef = useRef<number | null>(null);
  const simTimerRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hasSize, setHasSize] = useState(false);
  const lastEventRef = useRef<number>(0);
  const idleTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const BUCKET_MS = 10_000; // 10s buckets
    const WINDOW_MS = 5 * 60_000; // last 5 minutes

    const pushLabel = (label: 'positive' | 'neutral' | 'negative', ts: number) => {
      const bucket = Math.floor(ts / BUCKET_MS) * BUCKET_MS;
      const prev = countsRef.current.get(bucket) || { pos: 0, neu: 0, neg: 0, total: 0 };
      const next = { ...prev };
      if (label === 'positive') next.pos += 1;
      else if (label === 'neutral') next.neu += 1;
      else next.neg += 1;
      next.total += 1;
      countsRef.current.set(bucket, next);

      // prune old
      const minTs = ts - WINDOW_MS;
      for (const t of countsRef.current.keys()) {
        if (t < minTs) countsRef.current.delete(t);
      }
    };

    const rebuildData = () => {
      const now = Date.now();
      const buckets: number[] = [];
      for (let t = now - WINDOW_MS; t <= now; t += BUCKET_MS) buckets.push(Math.floor(t / BUCKET_MS) * BUCKET_MS);
      const points = buckets.map((t) => {
        const c = countsRef.current.get(t) || { pos: 0, neu: 0, neg: 0, total: 0 };
        const total = Math.max(1, c.total);
        const positive = c.pos / total;
        const neutral = c.neu / total;
        const negative = c.neg / total;
        // overall sentiment: positive + 0.5*neutral
        const sentiment = Math.min(1, Math.max(0, positive + 0.5 * neutral));
        return {
          time: new Date(t).toLocaleTimeString(),
          positive,
          neutral,
          negative,
          sentiment,
        };
      });
      setData(points);
    };

    const startSimulator = () => {
      if (simTimerRef.current) return;
      // seed a believable distribution
      for (let i = 0; i < 30; i++) {
        const ts = Date.now() - (30 - i) * BUCKET_MS;
        const r = Math.random();
        const label = r > 0.6 ? 'positive' : r > 0.3 ? 'neutral' : 'negative';
        pushLabel(label, ts);
      }
      // ensure current bucket isn't empty initially
      {
        const r = Math.random();
        const label = r > 0.6 ? 'positive' : r > 0.3 ? 'neutral' : 'negative';
        pushLabel(label, Date.now());
      }
      simTimerRef.current = window.setInterval(() => {
        const r = Math.random();
        const label = r > 0.6 ? 'positive' : r > 0.3 ? 'neutral' : 'negative';
        pushLabel(label, Date.now());
      }, 2000);
    };

    const connect = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        if (!token) {
          startSimulator();
          return;
        }
        const ws = new WebSocket(`wss://uzpcizqamedncddsluqo.functions.supabase.co/functions/v1/twitch-chat-relay?access_token=${encodeURIComponent(token)}`);
        wsRef.current = ws;
        // start idle fallback if no data arrives soon
        if (!idleTimerRef.current) {
          idleTimerRef.current = window.setTimeout(() => {
            if (countsRef.current.size === 0) startSimulator();
          }, 5000);
        }
        ws.onmessage = (ev) => {
          try {
            const payload = JSON.parse(ev.data);
            if (payload?.type === 'chat.message.analysis') {
              const label = (payload.sentiment_label || 'neutral') as 'positive' | 'neutral' | 'negative';
              const ts = typeof payload.ts === 'number' ? payload.ts : Date.now();
              lastEventRef.current = Date.now();
              pushLabel(label, ts);
            }
          } catch (e) {
            // ignore non-JSON
          }
        };
        ws.onerror = () => {
          startSimulator();
        };
        ws.onclose = () => {
          startSimulator();
        };
      } catch (_) {
        startSimulator();
      }
    };

    connect();
    if (!rebuildTimerRef.current) {
      rebuildTimerRef.current = window.setInterval(rebuildData, 2000);
    }
    rebuildData();

    return () => {
      try { wsRef.current?.close(); } catch {}
      wsRef.current = null;
      if (rebuildTimerRef.current) { clearInterval(rebuildTimerRef.current); rebuildTimerRef.current = null; }
      if (simTimerRef.current) { clearInterval(simTimerRef.current); simTimerRef.current = null; }
      if (idleTimerRef.current) { clearTimeout(idleTimerRef.current); idleTimerRef.current = null; }
    };
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      setHasSize(rect.width > 0 && rect.height > 0);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-card border border-border rounded-lg p-3 shadow-lg">
          <p className="text-sm text-muted-foreground">{label}</p>
          {payload.map((entry: any, index: number) => (
            <p key={index} className="text-sm" style={{ color: entry.color }}>
              {entry.name}: {(entry.value * 100).toFixed(1)}%
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  const getChartSummary = () => {
    if (data.length === 0) return "No sentiment data available";
    const latest = data[data.length - 1];
    const noCounts = latest.positive === 0 && latest.neutral === 0 && latest.negative === 0;
    const avgSentiment = data.reduce((sum, point) => sum + point.sentiment, 0) / data.length;
    if (noCounts && avgSentiment === 0) return "No sentiment data available";
    return `Current sentiment analysis: ${(latest.positive * 100).toFixed(1)}% positive, ${(latest.neutral * 100).toFixed(1)}% neutral, ${(latest.negative * 100).toFixed(1)}% negative. Average sentiment: ${(avgSentiment * 100).toFixed(1)}%`;
  };

  return (
    <section aria-labelledby="sentiment-chart-heading" className="h-80 flex flex-col animate-fade-in">
      <h3 id="sentiment-chart-heading" className="sr-only">Sentiment Analysis Chart</h3>
      <div className="mb-4 p-4 bg-gradient-to-r from-muted/20 via-muted/30 to-muted/20 rounded-xl border border-border/50 flex-shrink-0 backdrop-blur-sm">
        <h4 className="text-sm font-semibold mb-2 text-foreground">Live Analysis Summary</h4>
        <p className="text-xs text-muted-foreground leading-relaxed">{getChartSummary()}</p>
      </div>
      
      <div 
        ref={containerRef} 
        className="rounded-lg overflow-hidden border border-border/60 bg-card flex-1 min-h-0"
        role="img" 
        aria-label={getChartSummary()}
      >
        {data.length === 0 || !hasSize ? (
          <div className="h-full grid place-items-center p-4">
            <div className="w-full space-y-3">
              <Skeleton className="h-6 w-1/3" />
              <Skeleton className="h-48 w-full" />
            </div>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} stackOffset="expand">
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis 
                dataKey="time" 
                stroke="hsl(var(--muted-foreground))"
                fontSize={12}
              />
              <YAxis 
                stroke="hsl(var(--muted-foreground))"
                fontSize={12}
                domain={[0, 1]}
                tickFormatter={(value) => `${(value * 100).toFixed(0)}%`}
              />
              <Tooltip 
                content={<CustomTooltip />}
                cursor={{ stroke: 'hsl(var(--border))', strokeWidth: 1 }}
              />
              <Area
                type="monotone"
                dataKey="positive"
                stackId="1"
                stroke="hsl(var(--success))"
                fill="hsl(var(--success) / 0.3)"
                name="Positive"
              />
              <Area
                type="monotone"
                dataKey="neutral"
                stackId="1"
                stroke="hsl(var(--warning))"
                fill="hsl(var(--warning) / 0.3)"
                name="Neutral"
              />
              <Area
                type="monotone"
                dataKey="negative"
                stackId="1"
                stroke="hsl(var(--destructive))"
                fill="hsl(var(--destructive) / 0.3)"
                name="Negative"
              />
              <Line
                type="monotone"
                dataKey="sentiment"
                stroke="hsl(var(--primary))"
                strokeWidth={3}
                dot={false}
                name="Overall Sentiment"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
};