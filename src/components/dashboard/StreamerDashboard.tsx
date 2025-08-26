import React, { useState, useEffect, lazy, Suspense } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { GamingButton } from '@/components/ui/gaming-button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { Heart, Users, TrendingUp, Zap, MessageCircle, Eye, ThumbsUp, AlertTriangle } from 'lucide-react';
// import { SentimentChart } from './SentimentChart';
import { LiveChat } from './LiveChat';
import { AIEngagementSuggestions } from './AIEngagementSuggestions';
import { ViewerMetrics } from './ViewerMetrics';
import { DashboardHeader } from './DashboardHeader';
import { LiveStatsGrid } from './LiveStatsGrid';
import { DashboardLayout } from './DashboardLayout';
import VoiceInterface from "@/components/voice/VoiceInterface";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import PollManager from "@/components/polls/PollManager";
import PollWidget from "@/components/polls/PollWidget";
import PollOverlayBar from "@/components/polls/PollOverlayBar";
import Leaderboard from "@/components/gamification/Leaderboard";
import { Helmet } from "react-helmet-async";
import * as UITabs from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
// import SentimentTrends from "@/components/analytics/SentimentTrends";
// import ViewerRetention from "@/components/analytics/ViewerRetention";
// import CohortsWeekly from "@/components/analytics/CohortsWeekly";
// import ViewerJourney from "@/components/analytics/ViewerJourney";
import WidgetsManager, { WidgetLayout } from "./WidgetsManager";
import TwitchExtensionCard from "@/components/twitch/TwitchExtensionCard";
import RewardsWidget from "@/components/dashboard/RewardsWidget";

const SentimentChartLazy = lazy(() => import('./SentimentChart').then(m => ({ default: m.SentimentChart })));
const SentimentTrendsLazy = lazy(() => import('@/components/analytics/SentimentTrends'));
const ViewerRetentionLazy = lazy(() => import('@/components/analytics/ViewerRetention'));
const CohortsWeeklyLazy = lazy(() => import('@/components/analytics/CohortsWeekly'));
const ViewerJourneyLazy = lazy(() => import('@/components/analytics/ViewerJourney'));
// Backward-compatible aliases in case any legacy references remain after HMR
const SentimentChart = SentimentChartLazy as any;
const SentimentTrends = SentimentTrendsLazy as any;
const ViewerRetention = ViewerRetentionLazy as any;
const CohortsWeekly = CohortsWeeklyLazy as any;
const ViewerJourney = ViewerJourneyLazy as any;
export const StreamerDashboard = () => {
  const { toast } = useToast();
  const [isLive, setIsLive] = useState(false);
  const [currentViewers, setCurrentViewers] = useState(0);
  const [sentimentScore, setSentimentScore] = useState(0.78);
  const [engagementRate, setEngagementRate] = useState(0);
  const [messagesPerMinute, setMessagesPerMinute] = useState(0);
  const [twitchConnected, setTwitchConnected] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [streamerId, setStreamerId] = useState<string | null>(null);
  const [currentStreamId, setCurrentStreamId] = useState<string | null>(null);
  const [focusMode, setFocusMode] = useState(false);
  const [widgets, setWidgets] = useState<WidgetLayout>({
    sentimentChart: true,
    sentimentTrends: true,
    viewerRetention: true,
    cohorts: true,
    viewerJourney: true,
  });
  // Real-time data fetching and updates
  useEffect(() => {
    if (!streamerId) return;

    const fetchRealTimeStats = async () => {
      try {
        // Get current active stream
        const { data: activeStream } = await supabase
          .from('streams')
          .select('id')
          .eq('streamer_id', streamerId)
          .eq('is_live', true)
          .maybeSingle();

        if (activeStream) {
          setCurrentStreamId(activeStream.id);

          // Calculate engagement rate from recent events
          const { data: engagementEvents } = await supabase
            .from('engagement_events')
            .select('id, created_at')
            .eq('streamer_id', streamerId)
            .gte('created_at', new Date(Date.now() - 60 * 60 * 1000).toISOString()); // Last hour

          // Calculate messages per minute
          const { data: recentMessages } = await supabase
            .from('chat_messages')
            .select('id, created_at')
            .eq('stream_id', activeStream.id)
            .gte('created_at', new Date(Date.now() - 60 * 1000).toISOString()); // Last minute

          // Calculate engagement rate (events per viewer ratio)
          const engagementCount = engagementEvents?.length || 0;
          const viewerCount = Math.max(currentViewers, 1);
          const calculatedEngagementRate = Math.min(100, (engagementCount / viewerCount) * 100);
          
          setEngagementRate(calculatedEngagementRate);
          setMessagesPerMinute(recentMessages?.length || 0);

          // Update sentiment from recent messages
          const { data: sentimentData } = await supabase
            .from('chat_messages')
            .select('sentiment_score')
            .eq('stream_id', activeStream.id)
            .not('sentiment_score', 'is', null)
            .gte('created_at', new Date(Date.now() - 10 * 60 * 1000).toISOString()) // Last 10 minutes
            .limit(50);

          if (sentimentData && sentimentData.length > 0) {
            const avgSentiment = sentimentData.reduce((sum, msg) => sum + (msg.sentiment_score || 0.5), 0) / sentimentData.length;
            setSentimentScore(avgSentiment);
          }
        }
      } catch (error) {
        console.error('Error fetching real-time stats:', error);
      }
    };

    // Initial fetch
    fetchRealTimeStats();

    // Set up real-time subscriptions
    const engagementChannel = supabase
      .channel('engagement-updates')
      .on(
        'postgres_changes',
        { 
          event: 'INSERT', 
          schema: 'public', 
          table: 'engagement_events',
          filter: `streamer_id=eq.${streamerId}`
        },
        () => fetchRealTimeStats()
      )
      .subscribe();

    let chatChannel: ReturnType<typeof supabase.channel> | null = null;
    if (currentStreamId) {
      chatChannel = supabase
        .channel('chat-updates')
        .on(
          'postgres_changes',
          { 
            event: 'INSERT', 
            schema: 'public', 
            table: 'chat_messages',
            filter: `stream_id=eq.${currentStreamId}`
          },
          () => fetchRealTimeStats()
        )
        .subscribe();
    }


    // Update stats every 30 seconds
    const statsInterval = setInterval(fetchRealTimeStats, 30000);

    return () => {
      supabase.removeChannel(engagementChannel);
      if (chatChannel) supabase.removeChannel(chatChannel);
      clearInterval(statsInterval);
    };
  }, [streamerId, currentViewers, currentStreamId]);

  // Sync with Twitch data periodically; fallback to simulated metrics when not connected
  useEffect(() => {
    if (twitchConnected) return; // keep simulator only when not connected
    const interval = setInterval(() => {
      setCurrentViewers((prev) => Math.max(0, prev + Math.floor(Math.random() * 20) - 10));
      if (!streamerId) {
        setSentimentScore((prev) => Math.max(0, Math.min(1, prev + (Math.random() - 0.5) * 0.1)));
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [twitchConnected, streamerId]);

  const refreshTwitchData = async (notify = false) => {
    setFetching(true);
    try {
      const { data, error } = await supabase.functions.invoke("twitch-stream-data", { body: {} });
      if (error) throw error;
      if (data) {
        setTwitchConnected(true);
        setIsLive(Boolean((data as any).live));
        setCurrentViewers(Number((data as any).viewer_count || 0));
        if (notify) {
          toast({ title: 'Synced', description: (data as any).live ? 'Stream is live.' : 'Stream is offline.' });
        }
      }
    } catch (e: any) {
      const msg = e?.message || String(e);
      if (msg.includes('Twitch not connected')) {
        setTwitchConnected(false);
      } else {
        toast({ title: 'Sync failed', description: msg, variant: 'destructive' });
      }
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    // Try to fetch Twitch data on mount and keep it updated
    refreshTwitchData();
    const id = setInterval(() => refreshTwitchData(), 15000);
    return () => clearInterval(id);
  }, []);

  // Load dashboard widget layout
  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      const uid = u?.user?.id;
      if (!uid) return;
      const { data: w } = await supabase
        .from('dashboard_widgets')
        .select('layout')
        .eq('user_id', uid)
        .maybeSingle();
      if ((w as any)?.layout) setWidgets((w as any).layout as WidgetLayout);
    })();
  }, []);

  // Resolve streamerId and create stream session
  useEffect(() => {
    (async () => {
      const { data: userRes } = await supabase.auth.getUser();
      const uid = userRes?.user?.id;
      if (!uid) return;
      
      const { data: s } = await supabase.from('streamers').select('id').eq('user_id', uid).maybeSingle();
      if (s?.id) {
        setStreamerId(s.id as string);
        
        // Create or get current stream session
        const { data: existingStream } = await supabase
          .from('streams')
          .select('id')
          .eq('streamer_id', s.id)
          .eq('is_live', true)
          .maybeSingle();

        if (!existingStream) {
          // Create new stream session
          const { data: newStream } = await supabase
            .from('streams')
            .insert({
              streamer_id: s.id,
              title: 'Live Stream',
              is_live: true,
              started_at: new Date().toISOString()
            })
            .select('id')
            .single();
          
          if (newStream) {
            setCurrentStreamId(newStream.id);
          }
        } else {
          setCurrentStreamId(existingStream.id);
        }
      }
    })();
  }, []);

  // Removed viewer heartbeat on the streamer dashboard to prevent fake leaderboard entries
  // Viewers should trigger heartbeats from viewer-facing pages/components only
  // useEffect(() => {
  //   if (!streamerId) return;
  //   const tick = async () => {
  //     try {
  //       await supabase.functions.invoke('viewer-heartbeat', { body: { streamer_id: streamerId } });
  //     } catch (_) {}
  //   };
  //   tick();
  //   const hb = setInterval(tick, 60_000);
  //   return () => clearInterval(hb);
  // }, [streamerId]);

  const getSentimentColor = (score: number) => {
    if (score > 0.7) return 'text-success';
    if (score > 0.4) return 'text-warning';
    return 'text-destructive';
  };

  const getSentimentEmoji = (score: number) => {
    if (score > 0.8) return '😍';
    if (score > 0.6) return '😊';
    if (score > 0.4) return '😐';
    if (score > 0.2) return '😕';
    return '😞';
  };

  const handleTwitchConnect = async () => {
    try {
      const { data, error } = await supabase.functions.invoke("twitch-oauth-start", { body: {} });
      if (error) throw new Error(error.message);
      const w = window.open(data.url, "_blank", "height=700,width=500");
      window.addEventListener("message", (ev) => {
        if (ev.data?.type === 'twitch_connected') {
          setTwitchConnected(true);
          toast({ title: 'Twitch Connected', description: 'Your channel is linked.' });
          refreshTwitchData(true);
        }
      }, { once: true });
    } catch (e: any) {
      toast({ title: 'Connect failed', description: e.message || String(e), variant: 'destructive' });
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const end = new Date();
      const start = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
      const body = { start: start.toISOString().slice(0,10), end: end.toISOString().slice(0,10) };
      const { data, error } = await supabase.functions.invoke("export-analytics-report", { body });
      if (error) throw new Error(error.message);
      if ((data as any)?.url) {
        toast({ title: 'Report generated', description: 'Your CSV report is ready. Opening in a new tab.' });
        window.open((data as any).url, '_blank');
      } else {
        toast({ title: 'No report', description: 'No data available for the selected range.' });
      }
    } catch (e: any) {
      toast({ title: 'Export failed', description: e.message || String(e), variant: 'destructive' });
    } finally {
      setExporting(false);
    }
  };

  return (
    <DashboardLayout twitchConnected={twitchConnected}>
      <Helmet>
        <title>Crowdora Dashboard - Real-time Stream Analytics</title>
        <meta name="description" content="Monitor your stream performance with real-time analytics, sentiment analysis, and AI-powered engagement suggestions." />
      </Helmet>

      {/* Dashboard Header */}
      <DashboardHeader
        isLive={isLive}
        twitchConnected={twitchConnected}
        fetching={fetching}
        focusMode={focusMode}
        onFocusModeChange={setFocusMode}
        onTwitchConnect={handleTwitchConnect}
        onRefreshData={() => refreshTwitchData(true)}
      />

      <UITabs.Tabs defaultValue="overview" className="w-full mt-4">
        <UITabs.TabsList className="mb-4">
          <UITabs.TabsTrigger value="overview">Overview</UITabs.TabsTrigger>
          <UITabs.TabsTrigger value="analytics">Analytics</UITabs.TabsTrigger>
        </UITabs.TabsList>
        <UITabs.TabsContent value="overview">
          {/* Live Stats Grid */}
          <LiveStatsGrid
            currentViewers={currentViewers}
            sentimentScore={sentimentScore}
            engagementRate={engagementRate}
            messagesPerMinute={messagesPerMinute}
          />

          {/* Main Content Section */}
          <div className="space-y-6">
            {/* AI Suggestions (Desktop Only, Not in Focus Mode) */}
            {!focusMode && (
              <div className="hidden lg:block animate-fade-in">
                <AIEngagementSuggestions />
              </div>
            )}

            {/* Chat and Metrics Row */}
            {focusMode ? (
              <div className="grid grid-cols-1 gap-6">
                {/* Live Chat Only in Focus Mode */}
                <Card className="card-gaming overflow-hidden border-2 border-accent/20 bg-gradient-to-br from-background via-background to-accent/5">
                  <CardHeader className="relative">
                    <div className="absolute inset-0 -z-10 pointer-events-none bg-gradient-to-r from-accent/10 via-primary/5 to-transparent opacity-50" aria-hidden="true"></div>
                    <CardTitle className="relative z-20 flex items-center gap-3 text-lg font-bold">
                      <div className="p-2 rounded-full bg-gradient-to-br from-accent/20 to-primary/20 animate-pulse">
                        <MessageCircle className="w-5 h-5 text-accent" />
                      </div>
                      <span className="text-foreground font-semibold">
                        Live Chat Monitor
                      </span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="relative">
                    <LiveChat roomKey={currentStreamId || undefined} />
                  </CardContent>
                </Card>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Live Chat */}
                <Card className="card-gaming border-2 border-accent/20 bg-gradient-to-br from-background via-background to-accent/5 animate-fade-in hover-scale">
                  <CardHeader className="relative p-6">
                    <div className="absolute inset-0 -z-10 pointer-events-none bg-gradient-to-r from-accent/10 via-primary/5 to-transparent opacity-50" aria-hidden="true"></div>
                    <CardTitle className="relative z-20 flex items-center gap-3 text-lg font-bold">
                      <div className="p-2 rounded-full bg-gradient-to-br from-accent/20 to-primary/20 animate-pulse">
                        <MessageCircle className="w-5 h-5 text-accent" />
                      </div>
                      <span className="text-foreground font-semibold">
                        Live Chat Monitor
                      </span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="relative p-6 h-96 overflow-hidden">
                    <LiveChat roomKey={currentStreamId || undefined} />
                  </CardContent>
                </Card>

                {/* Viewer Metrics */}
                <Card className="card-gaming overflow-hidden border-2 border-primary/20 bg-gradient-to-br from-background via-background to-primary/5 animate-fade-in hover-scale" style={{ animationDelay: '100ms' }}>
                  <CardHeader className="relative">
                    <div className="absolute inset-0 -z-10 pointer-events-none bg-gradient-to-r from-primary/10 via-accent/5 to-transparent opacity-50" aria-hidden="true"></div>
                    <CardTitle className="relative z-20 flex items-center gap-3 text-lg font-bold">
                      <div className="p-2 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 animate-pulse">
                        <Eye className="w-5 h-5 text-primary" />
                      </div>
                      <span className="text-foreground font-semibold">
                        Viewer Insights
                      </span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="relative">
                    <ViewerMetrics />
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Engagement Tools Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                <PollOverlayBar />
                <PollWidget />
                <PollManager />
              </div>
              <div className="space-y-6">
                <Leaderboard />
                <RewardsWidget />
                <TwitchExtensionCard />
              </div>
            </div>
          </div>

        </UITabs.TabsContent>
        <UITabs.TabsContent value="analytics">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {widgets.sentimentChart && (
              <div className="lg:col-span-2">
                <Card className="card-gaming overflow-hidden border-2 border-primary/20 bg-gradient-to-br from-background via-background to-primary/5">
                  <CardHeader className="relative">
                    <div className="absolute inset-0 -z-10 pointer-events-none bg-gradient-to-r from-primary/10 via-accent/5 to-transparent opacity-50" aria-hidden="true"></div>
                    <CardTitle className="relative z-20 flex items-center gap-3 text-lg font-bold">
                      <div className="p-2 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 animate-pulse">
                        <TrendingUp className="w-5 h-5 text-primary" />
                      </div>
                      <span className="text-foreground font-semibold">
                        Real-time Sentiment Analysis
                      </span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="relative">
                    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
                      <SentimentChartLazy />
                    </Suspense>
                  </CardContent>
                </Card>
              </div>
            )}

            <div className="lg:col-span-2 grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 order-2 lg:order-1">
                <WidgetsManager value={widgets} onChange={setWidgets} />
              </div>
              <div className="flex justify-end order-1 lg:order-2">
                <Button onClick={handleExport} disabled={exporting} variant="secondary">
                  {exporting ? 'Exporting…' : 'Export CSV (last 14 days)'}
                </Button>
              </div>
            </div>

            {widgets.sentimentTrends && (
              <Suspense fallback={<Skeleton className="h-64 w-full" />}>
                <SentimentTrendsLazy />
              </Suspense>
            )}
            {widgets.viewerRetention && (
              <Suspense fallback={<Skeleton className="h-64 w-full" />}>
                <ViewerRetentionLazy />
              </Suspense>
            )}
            {widgets.cohorts && (
              <Suspense fallback={<Skeleton className="h-64 w-full" />}>
                <CohortsWeeklyLazy />
              </Suspense>
            )}
            {widgets.viewerJourney && (
              <Suspense fallback={<Skeleton className="h-64 w-full" />}>
                <ViewerJourneyLazy />
              </Suspense>
            )}
          </div>
        </UITabs.TabsContent>
      </UITabs.Tabs>

      <VoiceInterface />
    </DashboardLayout>
  );
};
