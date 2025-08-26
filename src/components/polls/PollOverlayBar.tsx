import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Users, BarChart3 } from "lucide-react";

// Compact, overlay-friendly poll results bar
const PollOverlayBar: React.FC<{ streamerId?: string }> = ({ streamerId: propStreamerId }) => {
  const [streamerId, setStreamerId] = useState<string | null>(propStreamerId ?? null);
  const [poll, setPoll] = useState<any | null>(null);

  useEffect(() => {
    let mounted = true;
    let updateChannel: ReturnType<typeof supabase.channel> | null = null;
    let insertChannel: ReturnType<typeof supabase.channel> | null = null;

    (async () => {
      let sId = propStreamerId || streamerId;

      // Resolve streamer id from authenticated user if not provided
      if (!sId) {
        const { data: userRes } = await supabase.auth.getUser();
        const uid = userRes?.user?.id;
        if (!uid) return;
        const { data: s } = await supabase
          .from("streamers")
          .select("id")
          .eq("user_id", uid)
          .maybeSingle();
        if (!mounted || !s?.id) return;
        sId = s.id;
        setStreamerId(sId);
      }

      // Initial fetch of active poll for this streamer
      const { data: p } = await supabase
        .from("polls")
        .select("id, question, options, results, is_active, created_at")
        .eq("streamer_id", sId!)
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .maybeSingle();

      if (mounted) setPoll(p ?? null);

      // Subscribe to updates on the current or next poll
      if (p?.id) {
        updateChannel = supabase
          .channel(`poll_overlay_${p.id}`)
          .on(
            'postgres_changes',
            { event: 'UPDATE', schema: 'public', table: 'polls', filter: `id=eq.${p.id}` },
            (payload) => {
              setPoll((prev) => ({ ...(prev || {}), ...(payload.new as any) }));
            }
          )
          .subscribe();
      } else {
        insertChannel = supabase
          .channel(`poll_overlay_insert_${sId}`)
          .on(
            'postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'polls', filter: `streamer_id=eq.${sId}` },
            (payload) => {
              const rec = payload.new as any;
              if (rec.is_active) {
                setPoll(rec);
                if (updateChannel) supabase.removeChannel(updateChannel);
                updateChannel = supabase
                  .channel(`poll_overlay_${rec.id}`)
                  .on(
                    'postgres_changes',
                    { event: 'UPDATE', schema: 'public', table: 'polls', filter: `id=eq.${rec.id}` },
                    (pl) => {
                      setPoll((prev) => ({ ...(prev || {}), ...(pl.new as any) }));
                    }
                  )
                  .subscribe();
              }
            }
          )
          .subscribe();
      }
    })();

    return () => {
      mounted = false;
      if (updateChannel) supabase.removeChannel(updateChannel);
      if (insertChannel) supabase.removeChannel(insertChannel);
    };
  }, [propStreamerId]);

  const totalVotes = useMemo(() => {
    if (!poll?.results) return 0;
    return Object.values(poll.results as Record<string, number>).reduce((a: any, b: any) => a + Number(b || 0), 0);
  }, [poll]);

  if (!poll) return null;

  return (
    <div className="rounded-xl border border-border/50 bg-gradient-to-r from-muted/30 to-muted/40 p-3">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-full bg-primary/20">
            <BarChart3 className="w-4 h-4 text-primary" />
          </div>
          <span className="text-sm font-medium">Live Poll Results</span>
        </div>
        <Badge variant="outline" className="text-xs">
          <Users className="w-3 h-3 mr-1" />
          {totalVotes}
        </Badge>
      </div>
      <div className="space-y-2">
        {(poll.options as string[]).map((opt: string) => {
          const count = Number((poll.results || {})[opt] || 0);
          const pct = totalVotes ? Math.round((count / totalVotes) * 100) : 0;
          return (
            <div key={opt} className="w-full">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="truncate max-w-[60%]">{opt}</span>
                <span className="tabular-nums text-muted-foreground">{pct}%</span>
              </div>
              <div className="w-full h-1.5 bg-muted/40 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-primary to-accent rounded-full transition-all duration-500"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default PollOverlayBar;
