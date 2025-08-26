import React, { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";

interface JourneyRow {
  user_id: string;
  first_seen: string;
  last_seen: string;
  active_days: number;
  sessions: number;
  total_points: number;
  last_event_at: string | null;
}

const ViewerJourney: React.FC = () => {
  const [streamerId, setStreamerId] = useState<string | null>(null);
  const [rows, setRows] = useState<JourneyRow[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [nameMap, setNameMap] = useState<Record<string, string>>({});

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
        const { data, error } = await supabase.rpc('get_analytics_viewer_journey', {
          p_streamer_id: streamerId,
          p_limit: 10,
        });
        if (error) throw error;
        setRows((data as any) || []);
      } finally {
        setLoading(false);
      }
    })();
  }, [streamerId]);

  const items = useMemo(() => rows || [], [rows]);

  // Fetch display names for listed viewers
  useEffect(() => {
    (async () => {
      const ids = Array.from(new Set((rows || []).map(r => r.user_id))).filter(Boolean);
      if (ids.length === 0) { setNameMap({}); return; }
      const { data } = await (supabase as any)
        .from('profiles')
        .select('user_id, display_name')
        .in('user_id', ids);
      const map: Record<string, string> = {};
      (data || []).forEach((p: any) => { if (p.user_id) map[p.user_id] = p.display_name || ''; });
      setNameMap(map);
    })();
  }, [rows]);

  return (
    <Card className="card-gaming overflow-hidden border-2 border-primary/20 bg-gradient-to-br from-background via-background to-primary/5 animate-fade-in">
      <CardHeader>
        <CardTitle className="flex items-center gap-3 text-lg font-bold">
          <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">Viewer Journey (top 10)</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="w-full h-32" />
        ) : items.length === 0 ? (
          <div className="text-sm text-muted-foreground">No viewer activity yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="text-left p-2">Viewer</th>
                  <th className="text-right p-2">Active Days</th>
                  <th className="text-right p-2">Sessions</th>
                  <th className="text-right p-2">Points</th>
                  <th className="text-right p-2">Last Seen</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => (
                  <tr key={r.user_id} className="border-t border-border/50">
                    <td className="p-2">{(nameMap[r.user_id] && nameMap[r.user_id].trim().length > 0) ? nameMap[r.user_id] : `${r.user_id.slice(0,8)}…`}</td>
                    <td className="p-2 text-right">{r.active_days}</td>
                    <td className="p-2 text-right">{r.sessions}</td>
                    <td className="p-2 text-right">{r.total_points}</td>
                    <td className="p-2 text-right">{new Date(r.last_seen).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default ViewerJourney;
