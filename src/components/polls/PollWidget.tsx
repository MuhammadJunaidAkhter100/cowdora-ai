import React, { useEffect, useMemo, useState, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { GamingButton } from "@/components/ui/gaming-button";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Vote, Clock, Users, CheckCircle } from "lucide-react";

const PollWidget: React.FC = () => {
  const { toast } = useToast();
  const [streamerId, setStreamerId] = useState<string | null>(null);
  const [poll, setPoll] = useState<any | null>(null);
  const [voting, setVoting] = useState<string | null>(null);
  const [selectedOption, setSelectedOption] = useState<string>("");
  const [timeRemaining, setTimeRemaining] = useState<number>(0);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const closedRef = useRef(false);
  useEffect(() => {
    let mounted = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let insertChannel: ReturnType<typeof supabase.channel> | null = null;
    (async () => {
      const { data: userRes } = await supabase.auth.getUser();
      const uid = userRes?.user?.id;
      if (!uid) return;
      const { data: s } = await supabase.from("streamers").select("id").eq("user_id", uid).maybeSingle();
      if (!mounted) return;
      if (!s?.id) return;
      setStreamerId(s.id as string);

      const { data: p } = await supabase
        .from("polls")
        .select("id, question, options, results, is_active, created_at")
        .eq("streamer_id", s.id)
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .maybeSingle();
      if (mounted) setPoll(p ?? null);

      // If we have an active poll, subscribe to its updates
      if (p?.id) {
        channel = supabase
          .channel(`poll_${p.id}`)
          .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'polls', filter: `id=eq.${p.id}` }, (payload) => {
            setPoll((prev) => ({ ...(prev || {}), ...(payload.new as any) }));
          })
          .subscribe();
      } else {
        // No active poll yet: subscribe to INSERT for new active poll for this streamer
        insertChannel = supabase
          .channel(`poll_insert_${s.id}`)
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'polls', filter: `streamer_id=eq.${s.id}` }, (payload) => {
            const rec = payload.new as any;
            if (rec.is_active) {
              setPoll(rec);
              // After we have a poll, also subscribe to its updates
              if (channel) supabase.removeChannel(channel);
              channel = supabase
                .channel(`poll_${rec.id}`)
                .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'polls', filter: `id=eq.${rec.id}` }, (pl) => {
                  setPoll((prev) => ({ ...(prev || {}), ...(pl.new as any) }));
                })
                .subscribe();
            }
          })
          .subscribe();
      }
    })();
    return () => {
      mounted = false;
      if (channel) supabase.removeChannel(channel);
      if (insertChannel) supabase.removeChannel(insertChannel);
    };
  }, []);

  // Poll countdown timer
  useEffect(() => {
    if (!poll) return;
    
    const pollStart = new Date(poll.created_at).getTime();
    const pollDuration = 30 * 1000; // 30 seconds
    
    const interval = setInterval(() => {
      const now = Date.now();
      const elapsed = now - pollStart;
      const remaining = Math.max(0, pollDuration - elapsed);
      setTimeRemaining(remaining);
      
      if (remaining === 0) {
        clearInterval(interval);
      }
    }, 1000);
    
    return () => clearInterval(interval);
  }, [poll]);

  useEffect(() => {
    if (poll && cardRef.current) {
      try {
        cardRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } catch (_) {}
      closedRef.current = false;
      toast({ title: 'New poll is live', description: poll.question });
    }
  }, [poll?.id]);

  useEffect(() => {
    if (!poll || !poll.is_active) return;
    if (timeRemaining === 0 && !closedRef.current) {
      closedRef.current = true;
      (async () => {
        try {
          await supabase.from('polls').update({ is_active: false }).eq('id', poll.id);
          const { data: userRes } = await supabase.auth.getUser();
          const uid = userRes?.user?.id;
          if (uid && streamerId) {
            await supabase.from('engagement_events').insert({
              user_id: uid,
              streamer_id: streamerId,
              type: 'poll_closed_auto',
              points_awarded: 0,
              metadata: { poll_id: poll.id }
            });
          }
          toast({ title: 'Poll ended', description: 'Auto-closed after 30s' });
        } catch (_) {}
      })();
    }
  }, [timeRemaining, poll?.id, poll?.is_active, streamerId]);

  const totalVotes = useMemo(() => {
    if (!poll?.results) return 0;
    return Object.values(poll.results as Record<string, number>).reduce((a: any, b: any) => a + Number(b || 0), 0);
  }, [poll]);

  const castVote = async () => {
    if (!selectedOption) return;
    
    setVoting(selectedOption);
    try {
      const { data: userRes } = await supabase.auth.getUser();
      const uid = userRes?.user?.id;
      if (!uid || !poll?.id) throw new Error('Not authenticated');
      const { error } = await supabase.from('poll_votes').insert({ poll_id: poll.id, user_id: uid, choice: selectedOption });
      if (error) throw error;
      toast({ title: 'Vote cast!', description: selectedOption });
      setSelectedOption("");
    } catch (e: any) {
      toast({ title: 'Vote failed', description: e.message || String(e), variant: 'destructive' });
    } finally {
      setVoting(null);
    }
  };

  const formatTime = (ms: number) => {
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  if (!poll) return (
    <Card className="card-gaming overflow-hidden border-2 border-primary/20 bg-gradient-to-br from-background via-background to-primary/5 animate-fade-in">
      <CardHeader className="relative">
        <div className="absolute inset-0 bg-gradient-to-r from-primary/10 via-accent/5 to-transparent opacity-50"></div>
        <CardTitle className="relative flex items-center gap-3 text-lg font-bold">
          <div className="p-2 rounded-full bg-gradient-to-br from-primary/20 to-accent/20">
            <Vote className="w-5 h-5 text-primary" />
          </div>
          <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            Live Poll
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="relative">
        <div className="flex items-center justify-center p-8 rounded-xl bg-gradient-to-r from-muted/30 to-muted/40 border border-border/50">
          <div className="text-center space-y-2">
            <div className="p-3 rounded-full bg-muted/50 mx-auto w-fit">
              <Vote className="w-6 h-6 text-muted-foreground" />
            </div>
            <p className="text-muted-foreground text-sm font-medium">No active poll</p>
            <p className="text-xs text-muted-foreground/70">Waiting for the next poll to start...</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <Card ref={cardRef} className="card-gaming overflow-hidden border-2 border-primary/20 bg-gradient-to-br from-background via-background to-primary/5 animate-fade-in">
      <CardHeader className="relative">
        <div className="absolute inset-0 bg-gradient-to-r from-primary/10 via-accent/5 to-transparent opacity-50"></div>
        <CardTitle className="relative flex items-center gap-3 text-lg font-bold" id="poll-title">
          <div className="p-2 rounded-full bg-gradient-to-br from-success/20 to-accent/20 animate-pulse">
            <Vote className="w-5 h-5 text-success" />
          </div>
          <span className="bg-gradient-to-r from-success to-accent bg-clip-text text-transparent">
            Live Poll
          </span>
          <Badge className="ml-auto bg-success/10 text-success border-success/20 animate-fade-in">
            <CheckCircle className="w-3 h-3 mr-1" />
            Active
          </Badge>
        </CardTitle>
        <div 
          className="relative flex items-center gap-2 text-sm text-muted-foreground animate-fade-in" 
          aria-live="assertive"
          aria-label={`Time remaining: ${formatTime(timeRemaining)}`}
          style={{ animationDelay: '200ms' }}
        >
          <Clock className="w-4 h-4" />
          <span className="font-medium">
            {timeRemaining > 0 ? formatTime(timeRemaining) : 'Poll Ended'}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-6 relative animate-fade-in" style={{ animationDelay: '300ms' }}>
        {/* Poll Question */}
        <div className="p-4 rounded-xl bg-gradient-to-r from-muted/30 to-muted/40 border border-border/50">
          <h4 className="font-semibold text-lg" id="poll-question">{poll.question}</h4>
        </div>
        
        {/* Poll Options */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h5 className="font-medium text-sm text-muted-foreground">Choose your option</h5>
            <Badge variant="outline" className="text-xs">
              <Users className="w-3 h-3 mr-1" />
              {totalVotes} votes
            </Badge>
          </div>
          
          <RadioGroup 
            value={selectedOption} 
            onValueChange={setSelectedOption}
            aria-labelledby="poll-question"
            className="space-y-3"
          >
            {(poll.options as string[]).map((opt: string, index: number) => {
              const count = Number((poll.results || {})[opt] || 0);
              const pct = totalVotes ? Math.round((count / totalVotes) * 100) : 0;
              const isSelected = selectedOption === opt;
              
              return (
                <div 
                  key={opt} 
                  className={`relative p-4 rounded-xl border transition-all duration-300 hover:border-primary/30 hover-scale animate-fade-in ${
                    isSelected 
                      ? 'bg-gradient-to-r from-primary/10 to-accent/10 border-primary/30' 
                      : 'bg-gradient-to-r from-muted/30 to-muted/40 border-border/50'
                  }`}
                  style={{ animationDelay: `${400 + index * 100}ms` }}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <RadioGroupItem value={opt} id={`option-${opt}`} />
                      <Label htmlFor={`option-${opt}`} className="font-medium cursor-pointer hover:text-primary transition-colors">
                        {opt}
                      </Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-xs" aria-label={`${count} votes`}>
                        {count}
                      </Badge>
                      <Badge 
                        className={`text-xs ${
                          pct > 0 ? 'bg-primary/10 text-primary border-primary/30' : 'bg-muted/30 text-muted-foreground'
                        }`}
                        aria-label={`${pct} percent of votes`}
                      >
                        {pct}%
                      </Badge>
                    </div>
                  </div>
                  
                  {/* Progress Bar */}
                  <div className="w-full bg-muted/30 rounded-full h-2 overflow-hidden">
                    <div 
                      className="bg-gradient-to-r from-primary to-accent h-full rounded-full transition-all duration-700 ease-out"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </RadioGroup>
        </div>
        
        {/* Vote Button */}
        <div className="pt-2">
          <GamingButton 
            size="sm" 
            variant="gaming" 
            disabled={!!voting || !selectedOption || timeRemaining === 0} 
            onClick={castVote}
            aria-describedby="poll-question"
            className="w-full hover-scale"
          >
            <Vote className="w-4 h-4 mr-2" />
            {voting ? 'Casting Vote...' : timeRemaining === 0 ? 'Poll Ended' : 'Cast Vote'}
          </GamingButton>
        </div>
      </CardContent>
    </Card>
  );
};

export default PollWidget;
