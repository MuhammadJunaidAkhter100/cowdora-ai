import React, { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { ResponsiveContainer, LineChart, Line, CartesianGrid, XAxis, YAxis, Tooltip, BarChart, Bar } from "recharts";
import { Users } from "lucide-react";

interface RetentionRow {
  bucket_date: string;
  dau: number;
  returning_7d: number;
}

const ViewerRetention: React.FC = () => {
  const [streamerId, setStreamerId] = useState<string | null>(null);
  const [rows, setRows] = useState<RetentionRow[] | null>(null);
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
        const since = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
        const { data, error } = await supabase.rpc('get_analytics_viewer_retention', {
          p_streamer_id: streamerId,
        });
        if (error) throw error;
        const all = (data as any) || [];
        const filtered = all.filter((r: any) => new Date(r.bucket_date) >= since)
          .sort((a: any, b: any) => new Date(a.bucket_date).getTime() - new Date(b.bucket_date).getTime());
        setRows(filtered);
      } finally {
        setLoading(false);
      }
    })();
  }, [streamerId]);

  const chartData = useMemo(() => {
    return (rows || []).map(r => ({
      d: new Date(r.bucket_date).toLocaleDateString(),
      dau: Number(r.dau || 0),
      returning: Number(r.returning_7d || 0),
      retention: r.dau ? Number(r.returning_7d) / Number(r.dau) : 0,
    }));
  }, [rows]);

  const latest = chartData.length ? chartData[chartData.length - 1] : null;

  return (
    <Card className="card-gaming overflow-hidden border-2 border-accent/20 bg-gradient-to-br from-background via-background to-accent/5 animate-fade-in">
      <CardHeader className="relative">
        <div className="absolute inset-0 bg-gradient-to-r from-accent/10 via-primary/5 to-transparent opacity-50"></div>
        <CardTitle className="relative flex items-center gap-3 text-lg font-bold">
          <div className="p-2 rounded-full bg-gradient-to-br from-accent/20 to-primary/20">
            <Users className="w-5 h-5 text-accent" />
          </div>
          <span className="bg-gradient-to-r from-accent to-primary bg-clip-text text-transparent">
            Viewer Retention (14d)
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {latest && (
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-lg bg-muted/30 border border-border/50">
              <div className="text-xs text-muted-foreground">DAU (last)</div>
              <div className="text-lg font-semibold">{latest.dau}</div>
            </div>
            <div className="p-3 rounded-lg bg-muted/30 border border-border/50">
              <div className="text-xs text-muted-foreground">Returning 7d</div>
              <div className="text-lg font-semibold">{latest.returning}</div>
            </div>
            <div className="p-3 rounded-lg bg-muted/30 border border-border/50">
              <div className="text-xs text-muted-foreground">Retention</div>
              <div className="text-lg font-semibold">{Math.round((latest.retention || 0) * 100)}%</div>
            </div>
          </div>
        )}

        <div className="h-64">
          {loading ? (
            <div className="h-full grid place-items-center"><Skeleton className="w-full h-40" /></div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="d" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <Tooltip />
                <Line type="monotone" dataKey="dau" stroke="hsl(var(--primary))" strokeWidth={3} dot={false} name="DAU" />
                <Line type="monotone" dataKey="returning" stroke="hsl(var(--success))" strokeWidth={2} dot={false} name="Returning 7d" />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default ViewerRetention;
