import React from "react";
import { Helmet } from "react-helmet-async";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Download, Filter, Calendar as CalendarIcon, RefreshCw } from "lucide-react";
import { format } from "date-fns";

interface Redemption {
  id: string;
  created_at: string;
  status: string;
  viewer_user_id: string;
  reward_id: string;
  stream_id: string | null;
}

interface RewardLite { id: string; title: string; cost_points: number; }
interface ProfileLite { user_id: string; display_name: string | null }

const STATUSES = ["pending", "approved", "fulfilled", "canceled"] as const;

const RedemptionsPage: React.FC = () => {
  const { session } = useAuth();
  const { toast } = useToast();

  const [streamerId, setStreamerId] = React.useState<string | null>(null);
  const [rewardsMap, setRewardsMap] = React.useState<Record<string, RewardLite>>({});
  const [profilesMap, setProfilesMap] = React.useState<Record<string, string>>({});

  const [status, setStatus] = React.useState<string>("all");
  const [fromDate, setFromDate] = React.useState<Date | undefined>(undefined);
  const [toDate, setToDate] = React.useState<Date | undefined>(undefined);
  const [page, setPage] = React.useState(1);
  const [perPage] = React.useState(20);

  const [loading, setLoading] = React.useState(false);
  const [updatingId, setUpdatingId] = React.useState<string | null>(null);
  const [rows, setRows] = React.useState<Redemption[]>([]);
  const [total, setTotal] = React.useState(0);

  const userId = session?.user?.id;

  const ldJson = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Crowdora Reward Redemptions",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: typeof window !== "undefined" ? `${window.location.origin}/redemptions` : "https://crowdora.app/redemptions",
    description: "View and manage reward redemptions with filters and exports.",
  };

  const loadStreamer = React.useCallback(async () => {
    if (!userId) return;
    const { data, error } = await supabase.from("streamers").select("id").maybeSingle();
    if (error) { console.error(error); return; }
    setStreamerId(data?.id ?? null);
  }, [userId]);

  const loadRewards = React.useCallback(async () => {
    if (!streamerId) return;
    const { data, error } = await supabase
      .from("rewards")
      .select("id, title, cost_points")
      .eq("streamer_id", streamerId);
    if (error) { console.error(error); return; }
    const map: Record<string, RewardLite> = {};
    (data || []).forEach((r) => { map[r.id] = r as RewardLite; });
    setRewardsMap(map);
  }, [streamerId]);

  const loadProfiles = React.useCallback(async (viewerIds: string[]) => {
    if (viewerIds.length === 0) return;
    const unique = Array.from(new Set(viewerIds));
    const { data, error } = await supabase
      .from("profiles")
      .select("user_id, display_name")
      .in("user_id", unique);
    if (error) { console.error(error); return; }
    const map: Record<string, string> = {};
    (data as ProfileLite[] | null)?.forEach((p) => { map[p.user_id] = p.display_name ?? ""; });
    setProfilesMap((prev) => ({ ...prev, ...map }));
  }, []);

  const loadRedemptions = React.useCallback(async () => {
    if (!streamerId) return;
    const rewardIds = Object.keys(rewardsMap);
    if (rewardIds.length === 0) { setRows([]); setTotal(0); return; }

    setLoading(true);
    let query = supabase
      .from("reward_redemptions")
      .select("id, created_at, status, viewer_user_id, reward_id, stream_id", { count: "exact" })
      .in("reward_id", rewardIds)
      .order("created_at", { ascending: false });

    if (status !== "all") {
      query = query.eq("status", status);
    }
    if (fromDate) {
      query = query.gte("created_at", fromDate.toISOString());
    }
    if (toDate) {
      const toEnd = new Date(toDate);
      toEnd.setHours(23, 59, 59, 999);
      query = query.lte("created_at", toEnd.toISOString());
    }

    const from = (page - 1) * perPage;
    const to = from + perPage - 1;
    query = query.range(from, to);

    const { data, count, error } = await query;
    setLoading(false);
    if (error) { console.error(error); toast({ title: "Failed to load redemptions", variant: "destructive" as any }); return; }

    setRows((data || []) as Redemption[]);
    setTotal(count || 0);

    // fetch display names
    loadProfiles(((data || []) as Redemption[]).map((r) => r.viewer_user_id));
  }, [streamerId, rewardsMap, status, fromDate, toDate, page, perPage, toast, loadProfiles]);

  React.useEffect(() => { loadStreamer(); }, [loadStreamer]);
  React.useEffect(() => { loadRewards(); }, [loadRewards]);
  React.useEffect(() => { setPage(1); }, [status, fromDate?.toISOString(), toDate?.toISOString()]);
  React.useEffect(() => { loadRedemptions(); }, [loadRedemptions]);

  React.useEffect(() => {
    const channel = supabase
      .channel("reward_redemptions-changes")
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reward_redemptions' }, () => {
        loadRedemptions();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [loadRedemptions]);

  const totalPages = Math.max(1, Math.ceil(total / perPage));

  const handleStatusUpdate = async (id: string, next: string) => {
    setUpdatingId(id);
    const { error } = await supabase.from('reward_redemptions').update({ status: next }).eq('id', id);
    setUpdatingId(null);
    if (error) { console.error(error); toast({ title: 'Update failed', description: error.message, variant: 'destructive' as any }); return; }
    toast({ title: 'Status updated' });
    setRows((prev) => prev.map((r) => r.id === id ? { ...r, status: next } : r));
  };

  const exportData = async (formatType: 'json' | 'csv') => {
    if (!streamerId) return;
    const rewardIds = Object.keys(rewardsMap);
    if (rewardIds.length === 0) return;

    let query = supabase
      .from("reward_redemptions")
      .select("id, created_at, status, viewer_user_id, reward_id, stream_id")
      .in("reward_id", rewardIds)
      .order("created_at", { ascending: false })
      .limit(5000);

    if (status !== "all") query = query.eq("status", status);
    if (fromDate) query = query.gte("created_at", fromDate.toISOString());
    if (toDate) {
      const toEnd = new Date(toDate); toEnd.setHours(23,59,59,999);
      query = query.lte("created_at", toEnd.toISOString());
    }

    const { data, error } = await query;
    if (error) { console.error(error); toast({ title: 'Export failed', description: error.message, variant: 'destructive' as any }); return; }
    const mapped = (data || []).map((r) => ({
      id: r.id,
      created_at: r.created_at,
      status: r.status,
      reward_title: rewardsMap[r.reward_id]?.title || r.reward_id,
      viewer_display_name: profilesMap[r.viewer_user_id] || '',
      viewer_user_id: r.viewer_user_id,
      stream_id: r.stream_id,
    }));

    if (formatType === 'json') {
      const blob = new Blob([JSON.stringify(mapped, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `redemptions-${Date.now()}.json`; a.click();
      URL.revokeObjectURL(url);
    } else {
      const header = ['id','created_at','status','reward_title','viewer_display_name','viewer_user_id','stream_id'];
      const rows = mapped.map((r) => header.map((h) => String((r as any)[h] ?? '')
        .replace(/"/g,'""')).map((cell) => `"${cell}"`).join(','));
      const csv = [header.join(','), ...rows].join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `redemptions-${Date.now()}.csv`; a.click();
      URL.revokeObjectURL(url);
    }
    toast({ title: 'Export complete' });
  };

  const statusBadge = (s: string) => {
    switch (s) {
      case 'fulfilled': return <Badge>{s}</Badge>;
      case 'approved': return <Badge>{s}</Badge>;
      case 'pending': return <Badge variant="secondary">{s}</Badge>;
      case 'canceled': return <Badge variant="secondary">{s}</Badge>;
      default: return <Badge variant="secondary">{s}</Badge>;
    }
  };

  return (
    <>
      <Helmet>
        <title>Redemptions | Crowdora</title>
        <meta name="description" content="Review, filter, and export reward redemptions." />
        <link rel="canonical" href={typeof window !== 'undefined' ? `${window.location.origin}/redemptions` : '/redemptions'} />
        <script type="application/ld+json">{JSON.stringify(ldJson)}</script>
      </Helmet>

      <main className="animate-fade-in">
        <section>
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-2xl font-semibold">Redemption History</h1>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => exportData('json')} className="hover-scale">
                <Download className="h-4 w-4" aria-hidden /> JSON
              </Button>
              <Button onClick={() => exportData('csv')} className="hover-scale">
                <Download className="h-4 w-4" aria-hidden /> CSV
              </Button>
            </div>
          </div>

          <Card className="mb-4">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Filter className="h-5 w-5" /> Filters</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 md:grid-cols-4">
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select onValueChange={(v) => setStatus(v)} value={status}>
                    <SelectTrigger aria-label="Status filter"><SelectValue placeholder="All" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      {STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>From</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="justify-start">
                        <CalendarIcon className="mr-2 h-4 w-4" aria-hidden />
                        {fromDate ? format(fromDate, 'PPP') : 'Pick a date'}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={fromDate}
                        onSelect={(d) => setFromDate(d ?? undefined)}
                        initialFocus
                        className="p-3 pointer-events-auto"
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                <div className="space-y-2">
                  <Label>To</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="justify-start">
                        <CalendarIcon className="mr-2 h-4 w-4" aria-hidden />
                        {toDate ? format(toDate, 'PPP') : 'Pick a date'}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={toDate}
                        onSelect={(d) => setToDate(d ?? undefined)}
                        initialFocus
                        className="p-3 pointer-events-auto"
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                <div className="space-y-2">
                  <Label>&nbsp;</Label>
                  <div className="flex gap-2">
                    <Button variant="secondary" onClick={() => { setStatus('all'); setFromDate(undefined); setToDate(undefined); setPage(1); }}>
                      Reset
                    </Button>
                    <Button variant="outline" onClick={() => loadRedemptions()}>
                      <RefreshCw className="h-4 w-4" aria-hidden /> Refresh
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Results ({total})</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Reward</TableHead>
                      <TableHead>Viewer</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="w-[200px]">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      Array.from({ length: 5 }).map((_, i) => (
                        <TableRow key={`s-${i}`} className="animate-fade-in">
                          <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                          <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                          <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                          <TableCell><Skeleton className="h-6 w-16" /></TableCell>
                          <TableCell><Skeleton className="h-9 w-40" /></TableCell>
                        </TableRow>
                      ))
                    ) : rows.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5}>
                          <div className="text-muted-foreground">No redemptions found for the selected filters.</div>
                        </TableCell>
                      </TableRow>
                    ) : (
                      rows.map((r) => (
                        <TableRow key={r.id} className="animate-fade-in">
                          <TableCell>{new Date(r.created_at).toLocaleString()}</TableCell>
                          <TableCell>
                            <div className="font-medium">{rewardsMap[r.reward_id]?.title || r.reward_id}</div>
                            <div className="text-xs text-muted-foreground">{rewardsMap[r.reward_id]?.cost_points?.toLocaleString()} pts</div>
                          </TableCell>
                          <TableCell>
                            <div className="font-medium">{profilesMap[r.viewer_user_id] || r.viewer_user_id.slice(0, 8)}</div>
                            <div className="text-xs text-muted-foreground">{r.viewer_user_id}</div>
                          </TableCell>
                          <TableCell>{statusBadge(r.status)}</TableCell>
                          <TableCell>
                            <div className="flex gap-2 flex-wrap">
                              <Select value={r.status} onValueChange={(v) => handleStatusUpdate(r.id, v)}>
                                <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  {STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                                </SelectContent>
                              </Select>
                              <Button size="sm" variant="outline" disabled={updatingId === r.id} onClick={() => handleStatusUpdate(r.id, 'fulfilled')} className="hover-scale">
                                {updatingId === r.id ? <RefreshCw className="h-4 w-4 animate-spin" aria-hidden /> : 'Mark fulfilled'}
                              </Button>
                              <Button size="sm" variant="destructive" disabled={updatingId === r.id} onClick={() => handleStatusUpdate(r.id, 'canceled')} className="hover-scale">
                                Cancel
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>

              <div className="flex items-center justify-between mt-4">
                <div className="text-sm text-muted-foreground">Page {page} of {totalPages}</div>
                <div className="flex gap-2">
                  <Button variant="outline" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</Button>
                  <Button variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>Next</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>
      </main>
    </>
  );
};

export default RedemptionsPage;
