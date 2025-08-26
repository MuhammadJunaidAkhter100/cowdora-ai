import React, { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";

interface CohortRow {
  cohort_week: string;
  size: number;
  retained_1w: number;
}

const CohortsWeekly: React.FC = () => {
  const [streamerId, setStreamerId] = useState<string | null>(null);
  const [rows, setRows] = useState<CohortRow[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      const uid = u?.user?.id;
      if (!uid) return;
      const { data: s } = await supabase.from('streamers').select('id').eq('user_id', uid).maybeSingle();
      if (s?.id) setStreamerId(s.id as string);
    })();
  }, []);

  useEffect(() => {
    if (!streamerId) return;
    (async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase.rpc('get_analytics_cohorts_weekly', {
          p_streamer_id: streamerId,
        });
        if (error) throw error;
        const sorted = ((data as any) || []).sort((a: any, b: any) => new Date(a.cohort_week).getTime() - new Date(b.cohort_week).getTime());
        setRows(sorted);
      } finally { setLoading(false); }
    })();
  }, [streamerId]);

  const chartData = useMemo(() => (rows || []).map(r => ({
    week: new Date(r.cohort_week).toLocaleDateString(),
    size: Number(r.size||0),
    retained: Number(r.retained_1w||0)
  })), [rows]);

  return (
    <Card className="card-gaming overflow-hidden border-2 border-accent/20 bg-gradient-to-br from-background via-background to-accent/5 animate-fade-in">
      <CardHeader>
        <CardTitle className="flex items-center gap-3 text-lg font-bold">
          <span className="bg-gradient-to-r from-accent to-primary bg-clip-text text-transparent">Cohort Retention (weekly)</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="relative h-64 p-2 sm:p-4 rounded-lg bg-gradient-to-br from-primary/5 via-background to-accent/5 border border-border/50 animate-fade-in">
        <div className="absolute inset-0 -z-10 pointer-events-none bg-gradient-to-tr from-primary/10 via-transparent to-accent/10" aria-hidden="true"></div>
        <div className="absolute inset-0 -z-10 opacity-[0.15] [background-image:radial-gradient(circle_at_1px_1px,hsl(var(--border))_1px,transparent_0)] [background-size:16px_16px]" aria-hidden>
        </div>
        {loading ? (
          <div className="h-full grid place-items-center"><Skeleton className="w-full h-40" /></div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="week" stroke="hsl(var(--muted-foreground))" fontSize={12} />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
              <Tooltip />
              <Legend />
              <Bar dataKey="size" name="Cohort Size" fill="hsl(var(--primary))" />
              <Bar dataKey="retained" name="Retained (1w)" fill="hsl(var(--accent))" />
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
};

export default CohortsWeekly;
