import React, { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Crown, Trophy, Medal, Star, Users, Zap } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface LeaderboardProps { streamerId?: string }

const Leaderboard: React.FC<LeaderboardProps> = ({ streamerId: streamerIdProp }) => {
  const [rows, setRows] = useState<{ user_id: string; points: number; name?: string }[]>([]);
  const [streamerId, setStreamerId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ownerUserId, setOwnerUserId] = useState<string | null>(null);
  const [mode, setMode] = useState<'active' | 'all'>('active');
  const resolveDisplayNames = async (items: { user_id: string; points: number; name?: string }[]) => {
    try {
      const unknownIds = items
        .filter(i => !i.name || i.name === i.user_id.slice(0, 8))
        .map(i => i.user_id);
      if (unknownIds.length === 0) return items;
      const { data: profs } = await supabase
        .from('profiles')
        .select('user_id, display_name')
        .in('user_id', unknownIds);
      if (!profs) return items;
      const nameMap = new Map<string, string>(
        (profs as any[])
          .filter(p => p.display_name && String(p.display_name).trim().length > 0)
          .map(p => [p.user_id as string, p.display_name as string])
      );
      return items.map(i => nameMap.has(i.user_id) ? { ...i, name: nameMap.get(i.user_id)! } : i);
    } catch {
      return items;
    }
  };

  const resolveNamesFromChat = async (sid: string, items: { user_id: string; points: number; name?: string }[]) => {
    try {
      const unknownIds = items
        .filter(i => !i.name || i.name === i.user_id.slice(0, 8))
        .map(i => i.user_id);
      if (unknownIds.length === 0) return items;
      const { data: stream } = await supabase
        .from('streams')
        .select('id')
        .eq('streamer_id', sid)
        .eq('is_live', true)
        .order('started_at', { ascending: false })
        .maybeSingle();
      const streamId = (stream as any)?.id as string | undefined;
      if (!streamId) return items;
      const { data: chats } = await supabase
        .from('chat_messages')
        .select('user_id, username')
        .eq('stream_id', streamId)
        .in('user_id', unknownIds)
        .order('created_at', { ascending: false });
      if (!chats) return items;
      const nameMap = new Map<string, string>();
      (chats as any[]).forEach(c => {
        if (c.username && !nameMap.has(c.user_id)) nameMap.set(c.user_id as string, c.username as string);
      });
      return items.map(i => nameMap.has(i.user_id) ? { ...i, name: nameMap.get(i.user_id)! } : i);
    } catch {
      return items;
    }
  };

  const resolveNamesFromViewers = async (items: { user_id: string; points: number; name?: string }[]) => {
    try {
      const unknownIds = items
        .filter(i => !i.name || i.name === i.user_id.slice(0, 8))
        .map(i => i.user_id);
      if (unknownIds.length === 0) return items;
      const { data: viewers } = await supabase
        .from('viewers')
        .select('user_id, display_name')
        .in('user_id', unknownIds);
      if (!viewers) return items;
      const nameMap = new Map<string, string>();
      (viewers as any[]).forEach(v => {
        if (v.display_name && !nameMap.has(v.user_id)) nameMap.set(v.user_id as string, v.display_name as string);
      });
      return items.map(i => nameMap.has(i.user_id) ? { ...i, name: nameMap.get(i.user_id)! } : i);
    } catch {
      return items;
    }
  };

  useEffect(() => {
    let mounted = true;
    let channel: any = null;

    const fetchOwnerLeaderboard = async (sid: string, excludeUid?: string) => {
      try {
        if (!mounted) return;
        setLoading(true);
        const rpcName = mode === 'active' ? 'get_public_leaderboard_for_active_stream' : 'get_public_leaderboard_for_streamer';
        const { data, error } = await supabase.rpc(rpcName, {
          p_streamer_id: sid,
          p_limit: 25,
        });
        if (!mounted) return;
        if (error) throw error;
        const mapped = (data as any[]).map((d: any) => ({
          user_id: d.user_id as string,
          points: Number(d.points),
          name: (d.name as string) || (d.user_id as string).slice(0, 8),
        }));
        let ready = await resolveDisplayNames(mapped);
        ready = await resolveNamesFromViewers(ready);
        ready = await resolveNamesFromChat(sid, ready);
        setRows(excludeUid ? ready.filter((row) => row.user_id !== excludeUid) : ready);
        setError(null);
      } catch (e) {
        console.error('Owner leaderboard fetch error', e);
        if (mounted) {
          setError('Failed to load leaderboard');
          setRows([]);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    const fetchPublicLeaderboard = async (sid: string) => {
      try {
        if (!mounted) return;
        setLoading(true);
        const rpcName = mode === 'active' ? 'get_public_leaderboard_for_active_stream' : 'get_public_leaderboard_for_streamer';
        const { data, error } = await supabase.rpc(rpcName, {
          p_streamer_id: sid,
          p_limit: 25,
        });
        if (!mounted) return;
        if (error) throw error;
        const mapped = (data as any[]).map((d: any) => ({
          user_id: d.user_id as string,
          points: Number(d.points),
          name: (d.name as string) || (d.user_id as string).slice(0, 8),
        }));
        let ready = await resolveDisplayNames(mapped);
        ready = await resolveNamesFromViewers(ready);
        setRows(ready);
        setError(null);
      } catch (e) {
        console.error('Public leaderboard fetch error', e);
        if (mounted) {
          setError('Failed to load leaderboard');
          setRows([]);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    (async () => {
      // If a streamer id is provided, use public RPC (viewer page)
      if (streamerIdProp) {
        const sid = streamerIdProp;
        setStreamerId(sid);
        await fetchPublicLeaderboard(sid);
        channel = supabase
          .channel(`lb-${sid}`)
          .on(
            'postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'engagement_events', filter: `streamer_id=eq.${sid}` },
            () => fetchPublicLeaderboard(sid)
          )
          .subscribe();
        return;
      }

      // Otherwise, resolve streamer id for the logged-in owner and use secure RPC
      const { data: userRes } = await supabase.auth.getUser();
      const uid = userRes?.user?.id;
      if (!uid) { setLoading(false); return; }
      setOwnerUserId(uid);
      const { data: s } = await supabase
        .from('streamers')
        .select('id')
        .eq('user_id', uid)
        .maybeSingle();
      if (!mounted) return;
      if (!s?.id) { setLoading(false); return; }
      const sid = s.id as string;
      setStreamerId(sid);
      await fetchOwnerLeaderboard(sid, uid);

      const excludeUid = uid;
      channel = supabase
        .channel(`lb-${sid}`)
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'engagement_events', filter: `streamer_id=eq.${sid}` },
          () => fetchOwnerLeaderboard(sid, excludeUid)
        )
        .subscribe();
    })();

    return () => {
      mounted = false;
      if (channel) supabase.removeChannel(channel);
    };
  }, [streamerIdProp, mode]);

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1:
        return <Crown className="w-5 h-5 text-yellow-500" />;
      case 2:
        return <Trophy className="w-5 h-5 text-gray-400" />;
      case 3:
        return <Medal className="w-5 h-5 text-orange-600" />;
      default:
        return <Star className="w-4 h-4 text-muted-foreground" />;
    }
  };

  const getRankBadgeColor = (rank: number) => {
    switch (rank) {
      case 1:
        return 'bg-gradient-to-r from-yellow-500/20 to-yellow-600/20 text-yellow-600 border-yellow-500/30';
      case 2:
        return 'bg-gradient-to-r from-gray-400/20 to-gray-500/20 text-gray-500 border-gray-400/30';
      case 3:
        return 'bg-gradient-to-r from-orange-600/20 to-orange-700/20 text-orange-600 border-orange-600/30';
      default:
        return 'bg-gradient-to-r from-primary/20 to-accent/20 text-primary border-primary/30';
    }
  };

  const getPointsBadgeColor = (rank: number) => {
    switch (rank) {
      case 1:
        return 'bg-gradient-to-r from-yellow-500/10 to-yellow-600/10 text-yellow-600';
      case 2:
        return 'bg-gradient-to-r from-gray-400/10 to-gray-500/10 text-gray-500';
      case 3:
        return 'bg-gradient-to-r from-orange-600/10 to-orange-700/10 text-orange-600';
      default:
        return 'bg-gradient-to-r from-accent/10 to-primary/10 text-accent';
    }
  };

  return (
    <Card className="card-gaming overflow-hidden border-2 border-accent/20 bg-gradient-to-br from-background via-background to-accent/5 animate-fade-in">
      <CardHeader className="relative">
        <div className="absolute inset-0 bg-gradient-to-r from-accent/10 via-primary/5 to-transparent opacity-50"></div>
        <div className="relative z-10 flex items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-3 text-lg font-bold" role="heading" aria-level={2}>
            <div className="p-2 rounded-full bg-gradient-to-br from-accent/20 to-primary/20 animate-pulse">
              <Users className="w-5 h-5 text-accent" />
            </div>
            <span className="bg-gradient-to-r from-accent to-primary bg-clip-text text-transparent">
              Top Fans Leaderboard
            </span>
          </CardTitle>
          <div className="flex items-center gap-1 rounded-md border border-border/40 bg-background/60 p-1">
            <button
              type="button"
              onClick={() => setMode('active')}
              aria-pressed={mode === 'active'}
              className={`px-2 py-1 text-xs rounded-sm transition-colors ${mode === 'active' ? 'bg-accent/20 text-accent' : 'text-muted-foreground hover:text-foreground'}`}
            >
              This stream
            </button>
            <button
              type="button"
              onClick={() => setMode('all')}
              aria-pressed={mode === 'all'}
              className={`px-2 py-1 text-xs rounded-sm transition-colors ${mode === 'all' ? 'bg-primary/20 text-primary' : 'text-muted-foreground hover:text-foreground'}`}
            >
              All-time
            </button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="relative">
        {error && (
          <div className="mb-3 text-sm text-destructive animate-fade-in">{error}</div>
        )}
        <ScrollArea className="h-80 pr-2" tabIndex={0} aria-label="Leaderboard list">
          <ul className="space-y-3 list-none" aria-label="Top fans entries">
            {loading && rows.length === 0 && (
              Array.from({ length: 5 }).map((_, i) => (
                <li key={`skeleton-${i}`} className="h-14 rounded-xl bg-muted/40 border border-border/50 animate-pulse" />
              ))
            )}
            {rows.map((r, idx) => {
              const rank = idx + 1;
              const formattedName = (!r.name || (r.user_id && r.name === r.user_id.slice(0,8)))
                ? `Viewer ${r.user_id.slice(0,4)}…`
                : r.name;
              return (
                <li 
                  key={r.user_id} 
                  className="flex items-center gap-4 p-4 rounded-xl bg-gradient-to-r from-muted/30 via-muted/40 to-muted/30 border border-border/50 hover:border-accent/30 hover:bg-gradient-to-r hover:from-muted/40 hover:via-muted/50 hover:to-muted/40 hover:shadow-lg hover:shadow-accent/10 transition-all duration-300 animate-fade-in hover-scale group"
                  style={{ animationDelay: `${idx * 100}ms` }}
                >
                  <div 
                    className={`flex items-center justify-center w-10 h-10 rounded-full border-2 transition-all duration-300 group-hover:shadow-md ${getRankBadgeColor(rank)}`}
                  >
                    {rank <= 3 ? getRankIcon(rank) : (
                      <span className="text-sm font-bold">#{rank}</span>
                    )}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold text-sm truncate group-hover:text-accent transition-colors">
                        {formattedName}
                      </span>
                      {rank <= 3 && (
                        <Badge 
                          variant="outline" 
                          className="text-xs px-2 py-1 animate-scale-in"
                          style={{ animationDelay: `${idx * 150}ms` }}
                        >
                          Top {rank}
                        </Badge>
                      )}
                    </div>
                  </div>
                  
                  <div className="text-right">
                    <Badge 
                      className={`text-sm font-bold px-3 py-1 ${getPointsBadgeColor(rank)} animate-scale-in`}
                      style={{ animationDelay: `${idx * 200}ms` }}
                    >
                      <Zap className="w-3 h-3 mr-1" />
                      {r.points.toLocaleString()}
                    </Badge>
                    <div className="text-xs text-muted-foreground mt-1">
                      points
                    </div>
                  </div>
                </li>
              );
            })}
            {rows.length === 0 && (
              <li className="text-center text-muted-foreground py-12 animate-fade-in list-none">
                <div className="relative mb-6">
                  <div className="absolute inset-0 bg-gradient-to-r from-accent/10 to-primary/10 rounded-full blur-xl"></div>
                  <div className="relative p-4 rounded-full bg-gradient-to-br from-muted/30 to-muted/50 border border-border/50 w-fit mx-auto">
                    <Trophy className="w-8 h-8 opacity-60 animate-pulse" />
                  </div>
                </div>
                <p className="text-lg font-medium mb-2">No fans yet</p>
                <p className="text-sm opacity-75">Leaderboard will populate as viewers engage with your stream</p>
              </li>
            )}
          </ul>
        </ScrollArea>
      </CardContent>
    </Card>
  );
};

export default Leaderboard;
