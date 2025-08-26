import React, { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart } from "recharts";
import { TrendingUp } from "lucide-react";

interface SentimentAgg {
  bucket_start: string;
  avg_sentiment: number;
  msg_count: number;
}

const SentimentTrends: React.FC = () => {
  const [streamerId, setStreamerId] = useState<string | null>(null);
  const [rows, setRows] = useState<SentimentAgg[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { data: userRes } = await supabase.auth.getUser();
        const uid = userRes?.user?.id;
        if (!uid) return;
        const { data: s } = await supabase.from('streamers').select('id').eq('user_id', uid).maybeSingle();
        if (s?.id) setStreamerId(s.id as string);
      } finally {}
    })();
  }, []);

  useEffect(() => {
    if (!streamerId) return;
    (async () => {
      setLoading(true);
      try {
        const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        const { data } = await (supabase as any)
          .from('analytics_sentiment_agg')
          .select('bucket_start, avg_sentiment, msg_count')
          .eq('streamer_id', streamerId)
          .eq('granularity', 'hour')
          .gte('bucket_start', since)
          .order('bucket_start', { ascending: true });
        setRows((data as any) || []);
      } finally {
        setLoading(false);
      }
    })();
  }, [streamerId]);

  const chartData = useMemo(() => {
    return (rows || []).map(r => ({
      t: new Date(r.bucket_start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      sentiment: Number(r.avg_sentiment || 0),
      msgs: Number(r.msg_count || 0),
    }));
  }, [rows]);

  return (
    <Card className="card-gaming overflow-hidden border-2 border-primary/20 bg-gradient-to-br from-background via-background to-primary/5 animate-fade-in">
      <CardHeader className="relative">
        <div className="absolute inset-0 bg-gradient-to-r from-primary/10 via-accent/5 to-transparent opacity-50"></div>
        <CardTitle className="relative flex items-center gap-3 text-lg font-bold">
          <div className="p-2 rounded-full bg-gradient-to-br from-primary/20 to-accent/20">
            <TrendingUp className="w-5 h-5 text-primary" />
          </div>
          <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            Sentiment Trends (24h)
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="h-64">
        {loading ? (
          <div className="h-full grid place-items-center"><Skeleton className="w-full h-40" /></div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="t" stroke="hsl(var(--muted-foreground))" fontSize={12} />
              <YAxis domain={[0, 1]} tickFormatter={(v) => `${Math.round(v*100)}%`} stroke="hsl(var(--muted-foreground))" fontSize={12} />
              <Tooltip formatter={(v:any) => typeof v === 'number' ? `${(v*100).toFixed(1)}%` : v} />
              <Line type="monotone" dataKey="sentiment" stroke="hsl(var(--primary))" strokeWidth={3} dot={false} name="Avg Sentiment" />
            </LineChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
};

export default SentimentTrends;
