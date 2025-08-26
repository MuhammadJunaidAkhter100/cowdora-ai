import React from "react";
import { Helmet } from "react-helmet-async";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

const AdminDashboard: React.FC = () => {
  const { toast } = useToast();
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [data, setData] = React.useState<{
    counts: { profiles: number; streamers: number; streams: number; activeStreams: number; viewers: number; rewards: number; polls: number; events: number };
    recentStreams: Array<{ id: string; title: string | null; started_at: string; is_live: boolean }>
  } | null>(null);
  const [granting, setGranting] = React.useState(false);

  const canonical = typeof window !== 'undefined' ? `${window.location.origin}/admin` : '/admin';

  const fetchStats = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error } = await supabase.functions.invoke('admin-stats');
      if (error) throw error;
      setData(data);
    } catch (e: any) {
      setError(e?.message || 'Unauthorized');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => { fetchStats(); }, [fetchStats]);

  const handleGrantAdmin = async () => {
    try {
      setGranting(true);
      const { data, error } = await supabase.functions.invoke('grant-admin');
      if (error || !data?.ok) throw new Error(error?.message || data?.error || 'Grant failed');
      toast({ title: 'Admin access granted', description: 'Reloading your admin dashboard…' });
      await fetchStats();
    } catch (e: any) {
      toast({ title: 'Grant failed', description: e?.message || 'Only the authorized email can self-grant.' });
    } finally {
      setGranting(false);
    }
  };

  return (
    <>
      <Helmet>
        <title>Admin Dashboard | Crowdora</title>
        <meta name="description" content="Administrative overview: system counts, recent streams, and controls." />
        <link rel="canonical" href={canonical} />
      </Helmet>

      <section>
        <h1 className="text-2xl font-semibold mb-4">Admin Dashboard</h1>

        {loading && <div className="text-muted-foreground">Loading…</div>}

        {!loading && error && (
          <Card>
            <CardHeader>
              <CardTitle>Access required</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-muted-foreground">You don’t have admin access yet. If you are the owner, grant yourself admin.</p>
              <Button onClick={handleGrantAdmin} disabled={granting}>
                {granting ? 'Granting…' : 'Grant admin access'}
              </Button>
              <p className="text-xs text-muted-foreground">Note: Only the account info@empactappsllc.com can self-grant.</p>
            </CardContent>
          </Card>
        )}

        {!loading && data && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {Object.entries(data.counts).map(([key, value]) => (
                <Card key={key} className="card-gaming">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm capitalize">{key.replace(/([A-Z])/g, ' $1')}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold">{value}</div>
                  </CardContent>
                </Card>
              ))}
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Recent Streams</CardTitle>
              </CardHeader>
              <CardContent>
                {data.recentStreams.length === 0 ? (
                  <p className="text-muted-foreground">No streams found.</p>
                ) : (
                  <ul className="space-y-2">
                    {data.recentStreams.map((s) => (
                      <li key={s.id} className="flex items-center justify-between border-b last:border-0 py-2">
                        <div>
                          <div className="font-medium truncate max-w-[60ch]">{s.title || 'Untitled stream'}</div>
                          <div className="text-xs text-muted-foreground">{new Date(s.started_at).toLocaleString()} • {s.is_live ? 'Live' : 'Ended'}</div>
                        </div>
                        <span className="text-xs px-2 py-1 rounded border">
                          {s.is_live ? 'LIVE' : 'OFFLINE'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </section>
    </>
  );
};

export default AdminDashboard;
