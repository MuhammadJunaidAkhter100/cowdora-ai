import React, { useState, useEffect } from 'react';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { TrendingUp, TrendingDown, Users, Crown, Heart, Star, Award } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

interface ViewerMetric {
  label: string;
  value: number;
  change: number;
  trend: 'up' | 'down' | 'stable';
  color: string;
}

interface TopViewer {
  userId?: string;
  username: string;
  points: number;
  level: number;
  badges: string[];
  isSubscriber: boolean;
}

export const ViewerMetrics = () => {
  const [metrics, setMetrics] = useState<ViewerMetric[]>([]);
  const [metricsLoading, setMetricsLoading] = useState<boolean>(false);
  const [topViewers, setTopViewers] = useState<TopViewer[]>([]);

  // Resolve display names from profiles for any unknown IDs
  const resolveDisplayNames = async (items: TopViewer[]) => {
    try {
      const unknownIds = items
        .filter(v => v.userId && v.username === String(v.userId).slice(0, 8))
        .map(v => v.userId!)
        .slice(0, 50);
      if (unknownIds.length === 0) return items;
      const { data: profs } = await supabase
        .from('profiles')
        .select('user_id, display_name')
        .in('user_id', unknownIds);
      if (!profs) return items;
      const map = new Map<string, string>();
      (profs as any[]).forEach(p => {
        if (p.display_name) map.set(String(p.user_id), String(p.display_name));
      });
      return items.map(v => (v.userId && map.has(v.userId) ? { ...v, username: map.get(v.userId)! } : v));
     } catch {
      return items;
    }
  };

  // Resolve names from viewers table as additional fallback
  const resolveViewerNames = async (items: TopViewer[]) => {
    try {
      const unknownIds = items
        .filter(v => v.userId && v.username === String(v.userId).slice(0, 8))
        .map(v => v.userId!)
        .slice(0, 50);
      if (unknownIds.length === 0) return items;
      const { data: viewers } = await supabase
        .from('viewers')
        .select('user_id, display_name')
        .in('user_id', unknownIds);
      if (!viewers) return items;
      const map = new Map<string, string>();
      (viewers as any[]).forEach(v => {
        if (v.display_name) map.set(String(v.user_id), String(v.display_name));
      });
      return items.map(v => (v.userId && map.has(v.userId) ? { ...v, username: map.get(v.userId)! } : v));
    } catch {
      return items;
    }
  };
  // Load top viewers for active stream with display names (via RPC joins profiles)
  useEffect(() => {
    let mounted = true;
    let channel: any = null;

    const run = async () => {
      try {
        const { data: u } = await supabase.auth.getUser();
        const uid = u?.user?.id;
        if (!uid || !mounted) return;

        const { data: s } = await supabase.from('streamers').select('id').eq('user_id', uid).maybeSingle();
        const sid = s?.id as string | undefined;
        if (!sid || !mounted) return;

        const fetchTop = async () => {
          if (!mounted) return;
          setMetricsLoading(true);
          try {
            const { data, error } = await supabase.rpc('get_public_leaderboard_for_active_stream', { p_streamer_id: sid, p_limit: 5 });
            if (error || !mounted) return;
            let mapped: TopViewer[] = (data as any[]).map((r: any) => ({
              userId: String(r.user_id),
              username: String(r.name ?? String(r.user_id).slice(0, 8)),
              points: Number(r.points || 0),
              level: 1,
              badges: [],
              isSubscriber: false,
            }));
            // Resolve names in order: profiles -> viewers -> chat
            mapped = await resolveDisplayNames(mapped);
            mapped = await resolveViewerNames(mapped);

            const { data: stream } = await supabase
              .from('streams')
              .select('id')
              .eq('streamer_id', sid)
              .eq('is_live', true)
              .order('started_at', { ascending: false })
              .maybeSingle();
            const streamId = (stream as any)?.id as string | undefined;

            const unknownIds = mapped
              .filter(v => v.userId && v.username === String(v.userId).slice(0, 8))
              .map(v => v.userId!)
              .slice(0, 25);

            if (streamId && unknownIds.length > 0) {
              const { data: chats } = await supabase
                .from('chat_messages')
                .select('user_id, username')
                .eq('stream_id', streamId)
                .in('user_id', unknownIds)
                .order('created_at', { ascending: false });
              if (chats) {
                const nameMap = new Map<string, string>();
                (chats as any[]).forEach(c => {
                  if (c.username && !nameMap.has(c.user_id)) nameMap.set(String(c.user_id), String(c.username));
                });
                mapped = mapped.map(v => (v.userId && nameMap.has(v.userId) ? { ...v, username: nameMap.get(v.userId)! } : v));
              }
            }

            if (mounted) {
              setTopViewers(mapped);
              try {
                const { data: insights } = await supabase.rpc('get_viewer_insights_for_active_stream', { p_streamer_id: sid });
                const row = (insights as any[])?.[0];
                if (row) {
                  setMetrics(prev => {
                    const getPrev = (label: string) => prev.find(m => m.label === label)?.value ?? 0;
                    const build = (label: string, value: number, color: string): ViewerMetric => {
                      const prevVal = getPrev(label);
                      const change = Math.round((value - prevVal) * 10) / 10;
                      const trend: 'up' | 'down' | 'stable' = change > 0 ? 'up' : change < 0 ? 'down' : 'stable';
                      return { label, value, change, trend, color };
                    };
                    return [
                      build('Active Chatters', Number(row.unique_chatters || 0), 'text-primary'),
                      build('Total Messages', Number(row.total_messages || 0), 'text-foreground'),
                      build('Messages / min', Math.round(Number(row.messages_per_min || 0) * 10) / 10, 'text-accent'),
                      build('Points Awarded', Number(row.points_total || 0), 'text-success'),
                      build('Active Viewers Today', Number(row.active_viewers_today || 0), 'text-warning'),
                    ];
                  });
                }
              } catch { /* ignore */ }
            }
          } finally {
            if (mounted) setMetricsLoading(false);
          }
        };

        await fetchTop();

        // Narrow chat message triggers to current live stream if available
        let liveStreamId: string | null = null;
        try {
          const { data: live } = await supabase
            .from('streams')
            .select('id')
            .eq('streamer_id', sid)
            .eq('is_live', true)
            .order('started_at', { ascending: false })
            .maybeSingle();
          liveStreamId = (live as any)?.id ?? null;
        } catch {}

        const base = supabase
          .channel(`vm-${sid}`)
          .on(
            'postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'engagement_events', filter: `streamer_id=eq.${sid}` },
            fetchTop
          );

        channel = (liveStreamId
          ? base.on(
              'postgres_changes',
              { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `stream_id=eq.${liveStreamId}` },
              fetchTop
            )
          : base.on(
              'postgres_changes',
              { event: 'INSERT', schema: 'public', table: 'chat_messages' },
              fetchTop
            )
        ).subscribe();
      } catch {
        // ignore
      }
    };

    run();

    return () => {
      mounted = false;
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'up':
        return <TrendingUp className="w-3 h-3 text-success" />;
      case 'down':
        return <TrendingDown className="w-3 h-3 text-destructive" />;
      default:
        return <div className="w-3 h-3" />;
    }
  };

  const getLevelBadgeColor = (level: number) => {
    if (level >= 10) return 'bg-accent text-accent-foreground';
    if (level >= 5) return 'bg-primary text-primary-foreground';
    return 'bg-secondary text-secondary-foreground';
  };

  const getBadgeIcon = (badge: string) => {
    switch (badge) {
      case 'vip':
        return <Crown className="w-3 h-3" />;
      case 'subscriber':
        return <Star className="w-3 h-3" />;
      case 'long-time':
        return <Award className="w-3 h-3" />;
      case 'active':
        return <Heart className="w-3 h-3" />;
      default:
        return null;
    }
  };

  return (
    <section aria-labelledby="viewer-metrics-heading" className="animate-fade-in">
      <h3 id="viewer-metrics-heading" className="sr-only">Viewer Metrics and Statistics</h3>
      <div className="space-y-6">
        {/* Metrics Grid */}
        <div className="grid grid-cols-2 gap-4" role="group" aria-labelledby="viewer-metrics-heading">
          {metricsLoading && (
            Array.from({ length: 5 }).map((_, i) => (
              <Card key={`metric-skel-${i}`} className="bg-muted/30 border border-border/50 animate-pulse h-24" />
            ))
          )}

          {!metricsLoading && metrics.length === 0 && (
            <Card className="col-span-2 border border-dashed">
              <CardContent className="p-4 text-sm text-muted-foreground">
                No insights yet. Start a live stream or engage in chat to populate real-time metrics.
              </CardContent>
            </Card>
          )}

          {!metricsLoading && metrics.length > 0 && metrics.map((metric, index) => (
            <Card 
              key={index} 
              className="bg-gradient-to-br from-muted/20 via-muted/30 to-muted/40 border border-border/50 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/10 transition-all duration-300 animate-fade-in hover-scale group"
              style={{ animationDelay: `${index * 100}ms` }}
            >
              <CardContent className="p-4 relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-50 group-hover:opacity-70 transition-opacity"></div>
                <div className="relative">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-medium text-muted-foreground">{metric.label}</span>
                    <div 
                      className="p-1 rounded-lg bg-gradient-to-br from-accent/10 to-primary/10 transition-all duration-300 group-hover:shadow-md"
                      aria-label={`Trend: ${metric.trend}`}
                    >
                      {getTrendIcon(metric.trend)}
                    </div>
                  </div>
                  <div className="flex items-end gap-2 mb-2">
                    <span className={`text-xl font-bold ${metric.color} group-hover:text-primary transition-colors`}>
                      {metric.label === 'Messages / min' ? Number(metric.value).toFixed(1) : metric.value}
                    </span>
                    <span 
                      className={`text-xs font-medium px-2 py-1 rounded-full ${metric.change >= 0 ? 'text-success bg-success/10' : 'text-destructive bg-destructive/10'}`}
                      aria-label={`Change: ${metric.change >= 0 ? 'increased' : 'decreased'} by ${Math.abs(metric.change)}`}
                    >
                      {metric.change >= 0 ? '+' : ''}{metric.label === 'Messages / min' ? Number(metric.change).toFixed(1) : metric.change}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Top Viewers Leaderboard */}
        <section aria-labelledby="top-viewers-heading" className="animate-fade-in" style={{ animationDelay: '400ms' }}>
          <h4 id="top-viewers-heading" className="font-semibold mb-4 flex items-center gap-3 text-base">
            <div className="p-2 rounded-full bg-gradient-to-br from-primary/20 to-accent/20">
              <Users className="w-4 h-4 text-primary" aria-hidden="true" />
            </div>
            <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              Top Viewers This Stream
            </span>
          </h4>
          <div className="space-y-3" role={topViewers.length ? "list" : undefined} aria-label="Top viewers leaderboard">
            {topViewers.map((viewer, index) => (
              <div 
                key={viewer.userId ?? viewer.username}
                className="flex items-center gap-4 p-4 rounded-xl bg-gradient-to-r from-muted/30 via-muted/40 to-muted/30 border border-border/50 hover:border-primary/30 hover:bg-gradient-to-r hover:from-muted/40 hover:via-muted/50 hover:to-muted/40 hover:shadow-lg hover:shadow-primary/10 transition-all duration-300 animate-fade-in hover-scale group"
                role="listitem"
                aria-label={`Rank ${index + 1}: ${viewer.username}, ${viewer.points.toLocaleString()} points, level ${viewer.level}`}
                style={{ animationDelay: `${(index + 5) * 100}ms` }}
              >
                <div 
                  className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-bold transition-all duration-300 group-hover:shadow-md ${
                    index === 0 ? 'bg-gradient-to-br from-yellow-500/20 to-yellow-600/20 text-yellow-600 border-2 border-yellow-500/30' :
                    index === 1 ? 'bg-gradient-to-br from-gray-400/20 to-gray-500/20 text-gray-500 border-2 border-gray-400/30' :
                    index === 2 ? 'bg-gradient-to-br from-orange-600/20 to-orange-700/20 text-orange-600 border-2 border-orange-600/30' :
                    'bg-gradient-to-br from-primary/20 to-accent/20 text-primary border-2 border-primary/30'
                  }`}
                  aria-label={`Rank ${index + 1}`}
                >
                  {index + 1}
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="font-semibold text-sm truncate group-hover:text-primary transition-colors">
                      {viewer.username && viewer.userId && viewer.username === String(viewer.userId).slice(0,8)
                        ? `Viewer ${String(viewer.userId).slice(0,4)}…`
                        : viewer.username}
                    </span>
                    {viewer.isSubscriber && (
                      <Badge variant="outline" className="text-xs px-2 py-1 border-accent/30 text-accent animate-scale-in" aria-label="Subscriber">
                        <Star className="w-2 h-2 mr-1" aria-hidden="true" />
                        SUB
                      </Badge>
                    )}
                    {viewer.level > 1 && (
                      <Badge 
                        className={`text-xs px-2 py-1 ${getLevelBadgeColor(viewer.level)} animate-scale-in`}
                        aria-label={`Level ${viewer.level}`}
                      >
                        LVL {viewer.level}
                      </Badge>
                    )}
                  </div>
                  
                  <div className="flex items-center gap-2" aria-label="User badges">
                    {viewer.badges.map((badge, badgeIndex) => (
                      <Badge 
                        key={badgeIndex} 
                        variant="outline" 
                        className="text-xs px-2 py-1 border-primary/20 text-primary animate-scale-in"
                        style={{ animationDelay: `${badgeIndex * 100}ms` }}
                      >
                        <span aria-hidden="true">{getBadgeIcon(badge)}</span>
                        <span className="ml-1 capitalize" aria-label={`Badge: ${badge}`}>{badge}</span>
                      </Badge>
                    ))}
                  </div>
                </div>
                
                <div className="text-right">
                  <div className="text-sm font-bold text-accent group-hover:text-primary transition-colors">
                    {viewer.points.toLocaleString()}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    points
                  </div>
                </div>
              </div>
            ))}
            {topViewers.length === 0 && (
              <div className="text-sm text-muted-foreground p-4 border border-dashed rounded-lg">
                No viewer engagement yet. Start streaming and interacting to see your top viewers here.
              </div>
            )}
          </div>
        </section>
      </div>
    </section>
  );
};