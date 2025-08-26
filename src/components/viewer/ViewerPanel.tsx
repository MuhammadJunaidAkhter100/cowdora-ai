import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { GamingButton } from '@/components/ui/gaming-button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Star, Users, Gift, Trophy, Crown, Zap, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAdaptivePolling } from '@/hooks/useAdaptivePolling';
interface Poll {
  id: string;
  question: string;
  options: Array<{ text: string; votes: number }>;
  totalVotes: number;
  timeLeft: number;
  hasVoted: boolean;
  userVote?: number;
}

interface LoyaltyReward {
  id: string;
  name: string;
  description: string;
  cost: number;
  icon: string;
  available: boolean;
}

export const ViewerPanel = () => {
  const [userPoints, setUserPoints] = useState(0);
  const [userLevel, setUserLevel] = useState(1);
  const [currentPoll, setCurrentPoll] = useState<Poll | null>(null);
  const [rewards, setRewards] = useState<LoyaltyReward[]>([]);
  const [leaderboard, setLeaderboard] = useState<Array<{ name: string; points: number }>>([]);
  const [extCfg, setExtCfg] = useState<{ showLeaderboard: boolean; showSentiment: boolean; theme: 'light' | 'dark' }>({ showLeaderboard: true, showSentiment: true, theme: 'dark' });
  const [streamerId, setStreamerId] = useState<string | null>(null);
  const [isVoting, setIsVoting] = useState(false);
  const [isRedeeming, setIsRedeeming] = useState(false);
  const { toast } = useToast();
  const [tab, setTab] = useState<'poll' | 'rewards'>('poll');
  const touchStartXRef = useRef<number | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [selectedReward, setSelectedReward] = useState<{ id: string; cost: number; name: string } | null>(null);
  const [pendingRewardId, setPendingRewardId] = useState<string | null>(null);
  // Twitch Extension auth (if embedded in Twitch)
  const [isExt, setIsExt] = useState(false);
  const [extToken, setExtToken] = useState<string | null>(null);

  useEffect(() => {
    const ext = (window as any)?.Twitch?.ext;
    if (!ext) return;
    setIsExt(true);
    try {
      ext.onAuthorized((auth: any) => {
        if (auth?.token) setExtToken(auth.token);
      });
      ext.onContext((ctx: any) => {
        if (ctx?.theme) {
          document.documentElement.setAttribute('data-theme', ctx.theme);
        }
      });
    } catch {}
  }, []);

  // Fetch state from Edge Function and refresh periodically
  const { intervalMs } = useAdaptivePolling(5000, 20000);
  useEffect(() => {
    if (!extToken) return;
    let timer: number | undefined;
    let mounted = true;
    const isFetchingRef = { current: false } as { current: boolean };

    const mapState = (data: any) => {
      // viewer info
      const pts = Number(data?.viewer?.loyalty_points ?? 0);
      const lvl = Number(data?.viewer?.level ?? 1);
      if (mounted) {
        setUserPoints(pts);
        setUserLevel(lvl);
      }
      // poll mapping
      const p = data?.poll || data?.active_poll;
      if (p && mounted) {
        const opts = Array.isArray(p.options)
          ? p.options.map((o: any) => ({ text: String(o.text ?? o), votes: Number(p.results?.[o.text ?? o] ?? 0) }))
          : [];
        const total = opts.reduce((sum: number, o: any) => sum + (o.votes || 0), 0);
        setCurrentPoll({ id: String(p.id), question: String(p.question), options: opts, totalVotes: total, timeLeft: Number(p.time_left ?? 0), hasVoted: Boolean(p.has_voted), userVote: undefined });
      } else if (mounted) {
        setCurrentPoll(null);
      }
      // rewards
      const rws = Array.isArray(data?.rewards) ? data.rewards : [];
      if (mounted) {
        setRewards(rws.map((r: any) => ({ id: String(r.id), name: String(r.title ?? r.name ?? 'Reward'), description: String(r.description ?? ''), cost: Number(r.cost_points ?? r.cost ?? 0), icon: '🎁', available: Boolean(r.is_active ?? true) })));
      }
      // leaderboard
      const lb = Array.isArray(data?.leaderboard) ? data.leaderboard : [];
      if (mounted) {
        setLeaderboard(lb.map((row: any) => ({ name: String(row.name ?? row.user_id ?? 'Viewer'), points: Number(row.points ?? 0) })));
      }
      // streamer id for realtime subscriptions
      const st = data?.streamer || data?.streamer_id ? { id: data?.streamer?.id ?? data?.streamer_id } : null;
      if (mounted && st?.id) setStreamerId(String(st.id));
      // extension config
      if (data?.extension) {
        setExtCfg({
          showLeaderboard: Boolean(data.extension.showLeaderboard ?? true),
          showSentiment: Boolean(data.extension.showSentiment ?? true),
          theme: (data.extension.theme === 'light' ? 'light' : 'dark'),
        });
      }
    };

    const load = async () => {
      if (isFetchingRef.current) return;
      isFetchingRef.current = true;
      try {
        const { data, error } = await supabase.functions.invoke('twitch-ext-state', { headers: { Authorization: `Bearer ${extToken}` } });
        if (!error && data) mapState(data);
      } finally {
        isFetchingRef.current = false;
      }
    };

    load();
    timer = window.setInterval(load, intervalMs);
    return () => { mounted = false; if (timer) window.clearInterval(timer); };
  }, [extToken, intervalMs]);

  // Realtime updates for poll changes
  useEffect(() => {
    if (!streamerId) return;
    let mounted = true;
    let updateChannel: ReturnType<typeof supabase.channel> | null = null;
    let insertChannel: ReturnType<typeof supabase.channel> | null = null;

    (async () => {
      // If we already have a current poll, subscribe to its updates
      if (currentPoll?.id) {
        updateChannel = supabase
          .channel(`viewer_panel_poll_${currentPoll.id}`)
          .on(
            'postgres_changes',
            { event: 'UPDATE', schema: 'public', table: 'polls', filter: `id=eq.${currentPoll.id}` },
            (payload) => {
              if (!mounted) return;
              const rec = payload.new as any;
              const opts = Array.isArray(rec.options)
                ? rec.options.map((o: any) => ({ text: String(o.text ?? o), votes: Number(rec.results?.[o.text ?? o] ?? 0) }))
                : [];
              const total = opts.reduce((sum: number, o: any) => sum + (o.votes || 0), 0);
              setCurrentPoll((prev) => prev ? ({ ...prev, options: opts, totalVotes: total }) : null);
            }
          )
          .subscribe();
      } else {
        // Listen for new active poll inserts
        insertChannel = supabase
          .channel(`viewer_panel_poll_insert_${streamerId}`)
          .on(
            'postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'polls', filter: `streamer_id=eq.${streamerId}` },
            (payload) => {
              const rec = payload.new as any;
              if (rec.is_active) {
                const opts = Array.isArray(rec.options)
                  ? rec.options.map((o: any) => ({ text: String(o.text ?? o), votes: Number(rec.results?.[o.text ?? o] ?? 0) }))
                  : [];
                const total = opts.reduce((sum: number, o: any) => sum + (o.votes || 0), 0);
                setCurrentPoll({ id: String(rec.id), question: String(rec.question), options: opts, totalVotes: total, timeLeft: Number(rec.time_left ?? 0), hasVoted: false, userVote: undefined });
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
  }, [streamerId, currentPoll?.id]);

const handleVote = async (optionIndex: number) => {
  if (!currentPoll || currentPoll.hasVoted || isVoting) return;
  setIsVoting(true);

  const choice = currentPoll.options[optionIndex]?.text || String(optionIndex);
  let ok = true;
  let rateLimited = false;

  if (isExt && extToken) {
    try {
      const { data, error } = await supabase.functions.invoke('twitch-ext-vote', {
        headers: { 'Authorization': `Bearer ${extToken}` },
        body: { choice },
      });
      if (error) {
        ok = false;
        const status = (error as any)?.context?.status ?? (error as any)?.status;
        const msg = String((error as any)?.message || '');
        rateLimited = status === 429 || /rate[_ -]?limited/i.test(msg);
      }
      if (data && (data as any).error === 'rate_limited') {
        ok = false;
        rateLimited = true;
      }
    } catch {
      ok = false;
    }
  }

  if (!ok && rateLimited) {
    toast({ title: 'Too fast', description: 'Please wait a few seconds and try again.' });
    setIsVoting(false);
    return;
  }

  setCurrentPoll(prev => {
    if (!prev) return null;
    const newOptions = [...prev.options];
    newOptions[optionIndex].votes++;
    return {
      ...prev,
      options: newOptions,
      totalVotes: prev.totalVotes + 1,
      hasVoted: true,
      userVote: optionIndex
    };
  });

  setUserPoints(prev => prev + 20);
  toast({ title: ok ? 'Vote counted' : 'Vote submitted', description: ok ? 'Thanks for voting!' : 'We’ll sync the results shortly.' });
  setIsVoting(false);
};

const promptRedeemReward = (reward: { id: string; cost: number; name: string }) => {
  if (userPoints < reward.cost) {
    toast({ title: 'Not enough points', description: 'Earn more points to redeem this reward.' });
    return;
  }
  setSelectedReward(reward);
  setConfirmOpen(true);
};

const handleRedeemReward = async (rewardId: string, cost: number) => {
  if (userPoints < cost || isRedeeming) {
    if (userPoints < cost) {
      toast({ title: 'Not enough points', description: 'Earn more points to redeem this reward.' });
    }
    return;
  }
  setIsRedeeming(true);
  setPendingRewardId(rewardId);

  let ok = true;
  if (isExt && extToken) {
    try {
      const { data, error } = await supabase.functions.invoke('twitch-ext-redeem', {
        headers: { 'Authorization': `Bearer ${extToken}` },
        body: { reward_id: rewardId },
      });
      if (error || !data || (typeof data === 'object' && 'ok' in (data as any) && (data as any).ok !== true)) {
        ok = false;
      }
    } catch (e) {
      ok = false;
    }
  }

  if (!ok) {
    toast({ title: 'Redemption failed', description: 'Please try again in a moment.' });
    setIsRedeeming(false);
    setPendingRewardId(null);
    return;
  }

  setUserPoints(prev => prev - cost);

  // Refresh from server to ensure consistency
  try {
    if (isExt && extToken) {
      const { data } = await supabase.functions.invoke('twitch-ext-state', { headers: { 'Authorization': `Bearer ${extToken}` } });
      const pts = Number((data as any)?.viewer?.loyalty_points);
      if (!Number.isNaN(pts)) setUserPoints(pts);
    }
  } catch {}

  toast({ title: 'Reward redeemed', description: 'Your redemption has been submitted!' });
  setIsRedeeming(false);
  setPendingRewardId(null);
};

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getProgressToNextLevel = () => {
    const basePoints = userLevel * 200;
    const nextLevelPoints = (userLevel + 1) * 200;
    const currentProgress = userPoints - basePoints;
    const maxProgress = nextLevelPoints - basePoints;
    return Math.min(100, (currentProgress / maxProgress) * 100);
  };

  return (
    <div className="w-80 bg-background border-l border-border pb-[env(safe-area-inset-bottom)]">
      <div className="p-4 border-b border-border">
        <h2 className="text-lg font-bold gradient-gaming bg-clip-text text-transparent">
          Crowdora Viewer
        </h2>
        <p className="text-sm text-muted-foreground">Interactive Extension Panel</p>
        {isExt && (
          <p className="text-xs text-muted-foreground">Twitch Extension Connected</p>
        )}
      </div>

      <div className="p-4 space-y-6" onTouchStart={(e) => { touchStartXRef.current = e.changedTouches?.[0]?.clientX ?? null; }} onTouchEnd={(e) => { const start = touchStartXRef.current ?? 0; const dx = (e.changedTouches?.[0]?.clientX ?? 0) - start; if (Math.abs(dx) > 50) { if (dx < 0 && tab === 'poll') setTab('rewards'); if (dx > 0 && tab === 'rewards') setTab('poll'); } touchStartXRef.current = null; }}>
        {/* User Stats */}
        <Card className="card-gaming">
          <CardContent className="p-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-lg bg-primary/20 glow-primary">
                <Star className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold">Level {userLevel}</h3>
                <p className="text-sm text-muted-foreground">{userPoints.toLocaleString()} points</p>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Progress to Level {userLevel + 1}</span>
                <span>{getProgressToNextLevel().toFixed(0)}%</span>
              </div>
              <Progress value={getProgressToNextLevel()} className="h-2" />
            </div>
          </CardContent>
        </Card>

        <Tabs value={tab} onValueChange={(v) => setTab(v as 'poll' | 'rewards')} className="w-full">
          <TabsList className="grid w-full grid-cols-2 sticky top-0 z-30 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b">
            <TabsTrigger value="poll">Active Poll</TabsTrigger>
            <TabsTrigger value="rewards">Rewards</TabsTrigger>
          </TabsList>

          <TabsContent value="poll" className="space-y-4">
            {currentPoll ? (
              <Card className="card-gaming">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm">{currentPoll.question}</CardTitle>
                    <Badge variant="outline" className="text-xs">
                      {formatTime(currentPoll.timeLeft)}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {currentPoll.options.map((option, index) => {
                    const percentage = currentPoll.totalVotes > 0 
                      ? (option.votes / currentPoll.totalVotes) * 100 
                      : 0;
                    const isUserVote = currentPoll.userVote === index;

                    return (
                      <div key={index}>
                        <GamingButton
                          variant={isUserVote ? "accent" : "outline"}
                          className="w-full justify-start mb-2 py-3 md:py-2 text-base md:text-sm"
                          onClick={() => handleVote(index)}
                          disabled={currentPoll.hasVoted || isVoting}
                        >
                          <span className="flex-1 text-left">{option.text}</span>
                          {currentPoll.hasVoted && (
                            <span className="text-xs">
                              {option.votes} ({percentage.toFixed(0)}%)
                            </span>
                          )}
                        </GamingButton>
                        {currentPoll.hasVoted && (
                          <Progress value={percentage} className="h-2 md:h-1.5" />
                        )}
                      </div>
                    );
                  })}
                  <div className="text-xs text-muted-foreground text-center">
                    {currentPoll.totalVotes} total votes
                    {!currentPoll.hasVoted && ' • +20 points for voting'}
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card className="card-gaming">
                <CardContent className="p-6 text-center">
                  <Users className="w-8 h-8 mx-auto mb-2 text-muted-foreground opacity-50" />
                  <p className="text-sm text-muted-foreground">No active polls</p>
                  <p className="text-xs text-muted-foreground">Check back soon!</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="rewards" className="space-y-3">
            {rewards.length > 0 ? (
              rewards.map((reward) => (
                <Card key={reward.id} className="card-gaming">
                  <CardContent className="p-3">
                    <div className="flex items-center gap-3">
                      <div className="text-2xl">{reward.icon}</div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-semibold text-sm">{reward.name}</h4>
                        <p className="text-xs text-muted-foreground">{reward.description}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="outline" className="text-xs">
                            <Zap className="w-2 h-2 mr-1" />
                            {reward.cost} pts
                          </Badge>
                          {!reward.available && (
                            <Badge variant="destructive" className="text-xs">
                              Unavailable
                            </Badge>
                          )}
                        </div>
                      </div>
                      <GamingButton
                        size="sm"
                        aria-label={`Redeem ${reward.name}`}
                        variant={userPoints >= reward.cost && reward.available ? "accent" : "ghost"}
                        disabled={userPoints < reward.cost || !reward.available || isRedeeming}
                        onClick={() => promptRedeemReward({ id: reward.id, cost: reward.cost, name: reward.name })}
                      >
                        {isRedeeming && pendingRewardId === reward.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Gift className="w-3 h-3" />
                        )}
                      </GamingButton>
                    </div>
                  </CardContent>
                </Card>
              ))
            ) : (
              <Card className="card-gaming">
                <CardContent className="p-6 text-center">
                  <Gift className="w-8 h-8 mx-auto mb-2 text-muted-foreground opacity-50" />
                  <p className="text-sm text-muted-foreground">No rewards available</p>
                  <p className="text-xs text-muted-foreground">Check back later for new rewards!</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>

        <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                Redeem {selectedReward ? `“${selectedReward.name}”` : 'reward'}?
              </AlertDialogTitle>
              <AlertDialogDescription>
                This will spend {selectedReward?.cost?.toLocaleString?.() ?? '…'} points. Proceed?
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setSelectedReward(null)}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  if (selectedReward) {
                    handleRedeemReward(selectedReward.id, selectedReward.cost);
                  }
                }}
                disabled={isRedeeming}
              >
                {isRedeeming ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Confirm'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

      </div>
    </div>
  );
};