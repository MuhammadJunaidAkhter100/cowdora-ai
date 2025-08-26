import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Gift, ToggleLeft, ToggleRight, Settings2 } from "lucide-react";
import { Link } from "react-router-dom";

interface Reward { id: string; title: string; cost_points: number; is_active: boolean; }
interface Redemption { id: string; created_at: string; reward_id: string; }

export default function RewardsWidget() {
  const { toast } = useToast();
  const [loading, setLoading] = React.useState(true);
  const [streamerId, setStreamerId] = React.useState<string | null>(null);
  const [rewards, setRewards] = React.useState<Reward[]>([]);
  const [redemptions, setRedemptions] = React.useState<Redemption[]>([]);
  const [togglingId, setTogglingId] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    try {
      const { data: userRes } = await supabase.auth.getUser();
      const uid = userRes?.user?.id;
      if (!uid) { setLoading(false); return; }
      const { data: s } = await supabase.from('streamers').select('id').eq('user_id', uid).maybeSingle();
      const sid = s?.id || null;
      setStreamerId(sid);
      if (!sid) { setRewards([]); setRedemptions([]); setLoading(false); return; }

      const { data: rewardsData } = await supabase
        .from('rewards')
        .select('id, title, cost_points, is_active')
        .eq('streamer_id', sid)
        .order('created_at', { ascending: false })
        .limit(20);

      setRewards((rewardsData || []) as Reward[]);

      if ((rewardsData || []).length) {
        const ids = (rewardsData || []).map((r: any) => r.id);
        const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
        const { data: redData } = await supabase
          .from('reward_redemptions')
          .select('id, created_at, reward_id')
          .in('reward_id', ids)
          .gte('created_at', since)
          .order('created_at', { ascending: false })
          .limit(2000);
        setRedemptions((redData || []) as Redemption[]);
      } else {
        setRedemptions([]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => { loadData(); }, [loadData]);

  React.useEffect(() => {
    const ch = supabase
      .channel('reward-redemptions-widget')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reward_redemptions' }, () => loadData())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [loadData]);

  const toggleActive = async (reward: Reward) => {
    setTogglingId(reward.id);
    const { error } = await supabase
      .from('rewards')
      .update({ is_active: !reward.is_active })
      .eq('id', reward.id)
      .eq('streamer_id', streamerId);
    setTogglingId(null);
    if (error) { toast({ title: 'Failed to update', description: error.message, variant: 'destructive' as any }); return; }
    setRewards((prev) => prev.map((r) => r.id === reward.id ? { ...r, is_active: !r.is_active } : r));
  };

  const today = new Date(); today.setHours(0,0,0,0);
  const todayISO = today.toISOString();

  const redemptionsToday = redemptions.filter((r) => r.created_at >= todayISO);
  const activeCount = rewards.filter((r) => r.is_active).length;
  const pointsSpentToday = redemptionsToday.reduce((sum, r) => {
    const rw = rewards.find((x) => x.id === r.reward_id); return sum + (rw?.cost_points || 0);
  }, 0);

  const counts7d: Record<string, number> = {};
  redemptions.forEach((r) => { counts7d[r.reward_id] = (counts7d[r.reward_id] || 0) + 1; });

  return (
    <Card className="card-gaming overflow-hidden border-2 border-accent/20 bg-gradient-to-br from-background via-background to-accent/5 animate-fade-in hover-scale">
      <CardHeader className="relative">
        <div className="absolute inset-0 -z-10 pointer-events-none bg-gradient-to-r from-accent/10 via-primary/5 to-transparent opacity-50" aria-hidden="true"></div>
        <CardTitle className="relative z-20 flex items-center justify-between gap-3 text-lg font-bold">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-full bg-gradient-to-br from-accent/20 to-primary/20 animate-pulse">
              <Gift className="w-5 h-5 text-accent" />
            </div>
            <span className="text-foreground font-semibold">Rewards</span>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="secondary">Active: {activeCount}</Badge>
            <Badge variant="secondary">Today: {redemptionsToday.length}</Badge>
            <Badge>Pts spent: {pointsSpentToday.toLocaleString()}</Badge>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Reward</TableHead>
                <TableHead>Cost</TableHead>
                <TableHead>7d uses</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-[220px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={`s-${i}`}>
                    <TableCell><Skeleton className="h-4 w-40" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-12" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-10" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-16" /></TableCell>
                    <TableCell><Skeleton className="h-9 w-40" /></TableCell>
                  </TableRow>
                ))
              ) : rewards.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5}>
                    <div className="text-muted-foreground">No rewards yet. Create one to boost engagement.</div>
                  </TableCell>
                </TableRow>
              ) : (
                rewards.slice(0, 5).map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.title}</TableCell>
                    <TableCell>{r.cost_points.toLocaleString()}</TableCell>
                    <TableCell>{counts7d[r.id] || 0}</TableCell>
                    <TableCell>{r.is_active ? <Badge>Active</Badge> : <Badge variant="secondary">Paused</Badge>}</TableCell>
                    <TableCell>
                      <div className="flex gap-2 flex-wrap">
                        <Button size="sm" variant="outline" disabled={togglingId === r.id} onClick={() => toggleActive(r)}>
                          {r.is_active ? (<><ToggleLeft className="h-4 w-4" /> Pause</>) : (<><ToggleRight className="h-4 w-4" /> Activate</>)}
                        </Button>
                        <Button asChild size="sm" variant="secondary">
                          <Link to={`/rewards?edit=${r.id}`}><Settings2 className="h-4 w-4" /> Edit</Link>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
        <div className="flex justify-end mt-3">
          <Button asChild variant="ghost" className="story-link">
            <Link to="/rewards">Manage rewards</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
