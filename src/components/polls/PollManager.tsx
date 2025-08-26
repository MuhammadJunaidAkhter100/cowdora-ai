import React, { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { GamingButton } from "@/components/ui/gaming-button";
import { useToast } from "@/components/ui/use-toast";
import { BarChart3, Vote, Plus, X, CheckCircle, Clock, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

const PollManager: React.FC = () => {
  const { toast } = useToast();
  const [streamerId, setStreamerId] = useState<string | null>(null);
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState("");
  const [creating, setCreating] = useState(false);
  const [activePoll, setActivePoll] = useState<any | null>(null);

  useEffect(() => {
    let mounted = true;
    let updateChannel: ReturnType<typeof supabase.channel> | null = null;
    let insertChannel: ReturnType<typeof supabase.channel> | null = null;
    (async () => {
      const { data: userRes } = await supabase.auth.getUser();
      const uid = userRes?.user?.id;
      if (!uid) return;
      const { data: s } = await supabase.from("streamers").select("id").eq("user_id", uid).maybeSingle();
      if (!mounted) return;
      if (s?.id) {
        setStreamerId(s.id as string);
        const { data: poll } = await supabase
          .from("polls")
          .select("id, question, options, results, is_active, created_at")
          .eq("streamer_id", s.id)
          .eq("is_active", true)
          .order("created_at", { ascending: false })
          .maybeSingle();
        if (poll) setActivePoll(poll);
        // Subscribe to INSERT for new active polls created elsewhere
        insertChannel = supabase
          .channel(`poll_mgr_insert_${s.id}`)
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'polls', filter: `streamer_id=eq.${s.id}` }, (payload) => {
            const rec = payload.new as any;
            if (rec.is_active) {
              setActivePoll(rec);
              // switch update channel to the new poll
              if (updateChannel) supabase.removeChannel(updateChannel);
              updateChannel = supabase
                .channel(`poll_mgr_update_${rec.id}`)
                .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'polls', filter: `id=eq.${rec.id}` }, (pl) => {
                  setActivePoll((prev) => ({ ...(prev || {}), ...(pl.new as any) }));
                })
                .subscribe();
            }
          })
          .subscribe();
        // If we already had a poll, subscribe to its updates
        if (poll?.id) {
          updateChannel = supabase
            .channel(`poll_mgr_update_${poll.id}`)
            .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'polls', filter: `id=eq.${poll.id}` }, (pl) => {
              setActivePoll((prev) => ({ ...(prev || {}), ...(pl.new as any) }));
            })
            .subscribe();
        }
      }
    })();
    return () => {
      mounted = false;
      if (updateChannel) supabase.removeChannel(updateChannel);
      if (insertChannel) supabase.removeChannel(insertChannel);
    };
  }, []);

  const parsedOptions = useMemo(
    () => options.split(",").map((o) => o.trim()).filter(Boolean).slice(0, 6),
    [options]
  );

  const createPoll = async () => {
    if (!streamerId) return;
    if (!question.trim() || parsedOptions.length < 2) {
      toast({ title: "Need at least 2 options", variant: "destructive" });
      return;
    }
    setCreating(true);
    try {
      const { data, error } = await supabase
        .from("polls")
        .insert({ streamer_id: streamerId, question, options: parsedOptions, is_active: true, results: {} })
        .select("id, question, options, results, is_active, created_at")
        .maybeSingle();
      if (error) throw error;
      setActivePoll(data);
      setQuestion("");
      setOptions("");
      toast({ title: "Poll created" });
    } catch (e: any) {
      toast({ title: "Create failed", description: e.message || String(e), variant: "destructive" });
    } finally {
      setCreating(false);
    }
  };

  const closePoll = async () => {
    if (!activePoll) return;
    try {
      await supabase.from("polls").update({ is_active: false }).eq("id", activePoll.id);
      setActivePoll(null);
      toast({ title: "Poll closed" });
    } catch (e: any) {
      toast({ title: "Close failed", description: e.message || String(e), variant: "destructive" });
    }
  };

  const getTotalVotes = () => {
    if (!activePoll?.results) return 0;
    return Object.values(activePoll.results as Record<string, number>).reduce((sum: number, count: number) => sum + count, 0);
  };

  const getOptionVotes = (option: string) => {
    return (activePoll?.results as Record<string, number>)?.[option] || 0;
  };

  const getVotePercentage = (option: string) => {
    const totalVotes = getTotalVotes();
    if (totalVotes === 0) return 0;
    return Math.round((getOptionVotes(option) / totalVotes) * 100);
  };

  return (
    <Card className="card-gaming overflow-hidden border-2 border-primary/20 bg-gradient-to-br from-background via-background to-primary/5 animate-fade-in">
      <CardHeader className="relative">
        <div className="absolute inset-0 bg-gradient-to-r from-primary/10 via-accent/5 to-transparent opacity-50"></div>
        <CardTitle className="relative flex items-center gap-3 text-lg font-bold">
          <div className="p-2 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 animate-pulse">
            <Vote className="w-5 h-5 text-primary" />
          </div>
          <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            Poll Manager
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6 relative animate-fade-in">
        {activePoll ? (
          <div className="space-y-4">
            {/* Active Poll Header */}
            <div className="flex items-center justify-between p-4 rounded-xl bg-gradient-to-r from-success/10 via-success/5 to-transparent border border-success/20">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-full bg-success/20">
                  <CheckCircle className="w-4 h-4 text-success" />
                </div>
                <div>
                  <Badge variant="outline" className="text-xs px-2 py-1 border-success/30 text-success mb-1">
                    <Clock className="w-3 h-3 mr-1" />
                    Live Poll
                  </Badge>
                  <p className="text-sm text-muted-foreground">Currently active</p>
                </div>
              </div>
              <Badge className="bg-success/10 text-success border-success/20">
                <Users className="w-3 h-3 mr-1" />
                {getTotalVotes()} votes
              </Badge>
            </div>

            {/* Poll Question */}
            <div className="p-4 rounded-xl bg-gradient-to-r from-muted/20 via-muted/30 to-muted/20 border border-border/50">
              <h3 className="font-semibold text-lg mb-2 text-foreground">{activePoll.question}</h3>
              <p className="text-sm text-muted-foreground">Viewers can vote on this poll</p>
            </div>

            {/* Poll Options with Results */}
            <div className="space-y-3">
              <h4 className="font-medium text-sm text-muted-foreground">Poll Options & Results</h4>
              {(activePoll.options as string[]).map((opt: string, index: number) => {
                const votes = getOptionVotes(opt);
                const percentage = getVotePercentage(opt);
                return (
                  <div 
                    key={opt} 
                    className="p-4 rounded-xl bg-gradient-to-r from-muted/30 to-muted/40 border border-border/50 hover:border-primary/30 transition-all duration-300 animate-fade-in hover-scale group"
                    style={{ animationDelay: `${index * 100}ms` }}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-medium group-hover:text-primary transition-colors">{opt}</span>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs">
                          {votes} votes
                        </Badge>
                        <Badge className="text-xs bg-primary/10 text-primary">
                          {percentage}%
                        </Badge>
                      </div>
                    </div>
                    {/* Progress Bar */}
                    <div className="w-full bg-muted/50 rounded-full h-2 overflow-hidden">
                      <div 
                        className="bg-gradient-to-r from-primary to-accent h-full rounded-full transition-all duration-500"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Close Poll Button */}
            <div className="pt-2">
              <GamingButton 
                variant="destructive" 
                onClick={closePoll}
                className="w-full hover-scale"
              >
                <X className="w-4 h-4 mr-2" />
                Close Poll
              </GamingButton>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Create Poll Header */}
            <div className="flex items-center gap-3 p-4 rounded-xl bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border border-primary/20">
              <div className="p-2 rounded-full bg-primary/20">
                <Plus className="w-4 h-4 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold">Create New Poll</h3>
                <p className="text-sm text-muted-foreground">Engage your audience with interactive polls</p>
              </div>
            </div>

            {/* Poll Form */}
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Poll Question</label>
                <Input 
                  placeholder="What would you like to ask your audience?"
                  value={question} 
                  onChange={(e) => setQuestion(e.target.value)}
                  className="bg-muted/30 border-border/50 focus:border-primary/50 transition-colors"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Poll Options</label>
                <Input 
                  placeholder="Option 1, Option 2, Option 3..."
                  value={options} 
                  onChange={(e) => setOptions(e.target.value)}
                  className="bg-muted/30 border-border/50 focus:border-primary/50 transition-colors"
                />
                <p className="text-xs text-muted-foreground">Separate options with commas (max 6 options)</p>
              </div>

              {/* Options Preview */}
              {parsedOptions.length > 0 && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">Preview</label>
                  <div className="flex flex-wrap gap-2">
                    {parsedOptions.map((opt: string, index: number) => (
                      <Badge 
                        key={opt}
                        variant="outline" 
                        className="px-3 py-1 bg-primary/10 text-primary border-primary/30 animate-scale-in"
                        style={{ animationDelay: `${index * 100}ms` }}
                      >
                        {opt}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Create Button */}
              <GamingButton 
                onClick={createPoll} 
                disabled={creating || !question.trim() || parsedOptions.length < 2}
                className="w-full hover-scale"
                variant="gaming"
              >
                <BarChart3 className="w-4 h-4 mr-2" />
                {creating ? "Creating Poll..." : "Create Poll"}
              </GamingButton>

              {parsedOptions.length < 2 && options.trim() && (
                <p className="text-xs text-warning">Please provide at least 2 options</p>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default PollManager;
