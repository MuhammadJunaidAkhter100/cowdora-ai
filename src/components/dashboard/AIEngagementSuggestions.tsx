import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { GamingButton } from '@/components/ui/gaming-button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Lightbulb, Zap, Users, MessageSquare, TrendingUp, Clock, Flame } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Switch } from '@/components/ui/switch';
import { useAdaptivePolling } from '@/hooks/useAdaptivePolling';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

interface AISuggestion {
  id: string;
  type: 'engagement' | 'content' | 'interaction' | 'timing';
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  action: string;
  confidence: number;
  status?: 'active' | 'dismissed' | 'acted';
  created_at?: string;
  stream_id?: string | null;
  metadata?: { signals?: string[] } | null;
}

export const AIEngagementSuggestions = () => {
  const [suggestions, setSuggestions] = useState<AISuggestion[]>([]);
  const [dismissedSuggestions, setDismissedSuggestions] = useState<Set<string>>(new Set());
const [streamerId, setStreamerId] = useState<string | null>(null);
const [activeStreamId, setActiveStreamId] = useState<string | null>(null);
const [waitingForSignals, setWaitingForSignals] = useState(false);

const { toast } = useToast();
  const [typeFilter, setTypeFilter] = useState<'all' | 'engagement' | 'content' | 'interaction' | 'timing'>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [loading, setLoading] = useState(true);
  const [autoFaqEnabled, setAutoFaqEnabled] = useState<boolean>(() => {
    try { return localStorage.getItem('autoFaqEnabled') === 'true'; } catch { return false; }
  });
  const [dataBackedOnly, setDataBackedOnly] = useState<boolean>(() => {
    try { return localStorage.getItem('dataBackedOnly') !== 'false'; } catch { return true; }
  });
  const [allowFallbacks, setAllowFallbacks] = useState<boolean>(() => {
    try { return localStorage.getItem('allowFallbacks') === 'true'; } catch { return false; }
  });
  const [generating, setGenerating] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const lastAutoGenRef = useRef<number>(0);
  const { intervalMs } = useAdaptivePolling(30000, 120000);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setInterval(() => setCooldown((c) => (c > 0 ? c - 1 : 0)), 1000);
    return () => window.clearInterval(id);
  }, [cooldown]);

  useEffect(() => {
    let isMounted = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    const init = async () => {
      const { data: userRes } = await supabase.auth.getUser();
      const uid = userRes?.user?.id;
      if (!uid) return;

      const { data: s, error } = await supabase
        .from('streamers')
        .select('id')
        .eq('user_id', uid)
        .maybeSingle();
      if (error || !s?.id) return;
      if (!isMounted) return;
      setStreamerId(s.id as string);

      // Resolve active stream id
      const { data: live } = await supabase
        .from('streams')
        .select('id, started_at')
        .eq('streamer_id', s.id)
        .eq('is_live', true)
        .order('started_at', { ascending: false })
        .maybeSingle();
      const liveId = (live as any)?.id ?? null;
      if (isMounted) setActiveStreamId(liveId);

      // Load initial suggestions (include metadata & stream_id)
      let q = supabase
        .from('ai_suggestions')
        .select('id, type, title, description, priority, action, confidence, status, created_at, metadata, stream_id')
        .eq('streamer_id', s.id)
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .limit(20);
      if (liveId) q = q.eq('stream_id', liveId);
      const { data: initial, error: qErr } = await q;
      if (!qErr && isMounted && initial) setSuggestions(initial as any);
      if (isMounted) setLoading(false);

      const baseChannel = supabase
        .channel('ai_suggestions_stream');

      // Insert events
      if (liveId) {
        baseChannel.on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'ai_suggestions', filter: `streamer_id=eq.${s.id},stream_id=eq.${liveId}` },
          (payload) => {
            const rec = payload.new as any;
            if (rec.status === 'active') setSuggestions(prev => [rec, ...prev].slice(0, 20));
          }
        );
      } else {
        baseChannel.on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'ai_suggestions', filter: `streamer_id=eq.${s.id}` },
          (payload) => {
            const rec = payload.new as any;
            if (activeStreamId && rec.stream_id && rec.stream_id !== activeStreamId) return;
            if (rec.status === 'active') setSuggestions(prev => [rec, ...prev].slice(0, 20));
          }
        );
      }

      // Update events
      if (liveId) {
        baseChannel.on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'ai_suggestions', filter: `streamer_id=eq.${s.id},stream_id=eq.${liveId}` },
          (payload) => {
            const rec = payload.new as any;
            setSuggestions(prev => prev.map(r => r.id === rec.id ? rec : r).filter(r => (r as any).status === 'active'));
          }
        );
      } else {
        baseChannel.on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'ai_suggestions', filter: `streamer_id=eq.${s.id}` },
          (payload) => {
            const rec = payload.new as any;
            if (activeStreamId && rec.stream_id && rec.stream_id !== activeStreamId) return;
            setSuggestions(prev => prev.map(r => r.id === rec.id ? rec : r).filter(r => (r as any).status === 'active'));
          }
        );
      }

      channel = baseChannel.subscribe();
    };

    init();

    return () => {
      isMounted = false;
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    try { localStorage.setItem('autoFaqEnabled', autoFaqEnabled ? 'true' : 'false'); } catch {}
  }, [autoFaqEnabled]);
  useEffect(() => {
    try { localStorage.setItem('dataBackedOnly', dataBackedOnly ? 'true' : 'false'); } catch {}
  }, [dataBackedOnly]);
  useEffect(() => {
    try { localStorage.setItem('allowFallbacks', allowFallbacks ? 'true' : 'false'); } catch {}
  }, [allowFallbacks]);

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'engagement':
        return <TrendingUp className="w-4 h-4" />;
      case 'content':
        return <MessageSquare className="w-4 h-4" />;
      case 'interaction':
        return <Users className="w-4 h-4" />;
      case 'timing':
        return <Clock className="w-4 h-4" />;
      default:
        return <Lightbulb className="w-4 h-4" />;
    }
  };

  const getPriorityColor = (priority: string): "destructive" | "secondary" | "default" | "outline" => {
    switch (priority) {
      case 'high':
        return 'destructive';
      case 'medium':
        return 'default';
      case 'low':
        return 'secondary';
      default:
        return 'secondary';
    }
  };

  const parseOptionsFromText = (text: string): string[] => {
    if (!text) return [];
    const vsSplit = text.split(/\s+vs\s+/i);
    let opts: string[] = [];
    if (vsSplit.length > 1) {
      opts = vsSplit;
    } else {
      opts = text.split(/,|\||\/|·/).map(s => s.trim());
    }
    return Array.from(new Set(opts.filter(Boolean))).slice(0, 4);
  };

  const startPollFromSuggestion = async (s: AISuggestion) => {
    if (!streamerId) {
      toast({ title: 'No streamer context', description: 'Cannot start poll without streamer', variant: 'destructive' });
      return;
    }
    const options = parseOptionsFromText(s.description);
    const question = s.title || 'What should we do next?';
    const finalOptions = options.length >= 2 ? options : ['Yes', 'No'];
    const { data, error } = await supabase
      .from('polls')
      .insert({ streamer_id: streamerId, question, options: finalOptions, is_active: true, results: {} })
      .select('id')
      .maybeSingle();
    if (error) throw error;
    toast({ title: 'Poll started', description: question });
    return data;
  };

  const simulateHypeSpike = () => {
    const sug: AISuggestion = {
      id: `local-${Date.now()}`,
      type: 'engagement',
      title: 'Sentiment spike detected! Run a quick poll?',
      description: 'Aggressive rush vs Defensive approach vs Mixed strategy',
      priority: 'high',
      action: 'Start Poll',
      confidence: 0.92,
      status: 'active'
    };
    setSuggestions(prev => [sug, ...prev]);
    toast({ title: 'AI insight', description: 'Simulated hype spike created a poll suggestion.' });
  };

  const addLocalFallbackSuggestion = (reason: string) => {
    if (!allowFallbacks) {
      toast({ title: 'Fallbacks disabled', description: 'Enable "Allow fallbacks" to show generic suggestions.' });
      return;
    }
    const sug: AISuggestion = {
      id: `fallback-${Date.now()}`,
      type: 'engagement',
      title: 'Start a quick viewer poll',
      description: 'Aggressive rush vs Defensive hold vs Explore map vs Q&A',
      priority: 'medium',
      action: 'Start Poll',
      confidence: 0.5,
      status: 'active'
    };
    setSuggestions(prev => [sug, ...prev].slice(0, 20));
  };

  const generateWithAI = async () => {
    if (!streamerId) {
      toast({ title: 'No streamer context', description: 'Sign in and connect your channel.', variant: 'destructive' });
      return;
    }
    try {
      setGenerating(true);
      const { data, error } = await supabase.functions.invoke('ai-engagement-assistant', {
        body: { streamer_id: streamerId },
      });
      if (error) {
        console.debug('AI function non-2xx (handled):', error);
        const status = (error as any)?.context?.status ?? (error as any)?.status;
        const body = (error as any)?.context?.body ?? (error as any)?.message ?? '';
        if (status === 429) {
          setCooldown(30);
          toast({ title: 'Slow down', description: 'Please wait a bit before generating again.' });
          return;
        } else if (status === 204) {
          setWaitingForSignals(true);
          toast({ title: 'Waiting for live signals', description: 'We need recent chat/activity to generate data-backed suggestions.' });
          return;
        } else if (status === 402 || /openai_insufficient_quota/i.test(String(body))) {
          setCooldown(60);
          toast({ title: 'OpenAI quota exceeded', description: 'Using local fallback suggestions for now.' });
          addLocalFallbackSuggestion('quota');
          return;
        } else if (status === 502 || /openai_model_not_found/i.test(String(body))) {
          setCooldown(20);
          toast({ title: 'Model issue', description: 'Model unavailable. Using local fallback.' });
          addLocalFallbackSuggestion('model');
          return;
        } else if (/openai_auth_error/i.test(String(body))) {
          toast({ title: 'OpenAI auth error', description: 'Server could not authenticate with OpenAI. Please check server API key.', variant: 'destructive' });
          return;
        }
        toast({ title: 'Generation failed', description: typeof body === 'string' ? body : 'Unknown error', variant: 'destructive' });
        addLocalFallbackSuggestion('generic_error');
        setCooldown((c) => Math.max(c, 15));
        return;
      }
      if (data == null) {
        setWaitingForSignals(true);
        toast({ title: 'Waiting for live signals', description: 'We need recent chat/activity to generate data-backed suggestions.' });
        return;
      }
      const incoming = (data as any)?.suggestions || [];
      if (!Array.isArray(incoming) || incoming.length === 0) {
        toast({ title: 'No new suggestions', description: 'AI did not return suggestions at this time.' });
      } else {
        setSuggestions(prev => {
          const merged = [...incoming, ...prev];
          const dedup = merged.filter((s, i) => merged.findIndex(x => x.id === s.id) === i);
          return dedup.slice(0, 20);
        });
        toast({ title: 'AI suggestions added', description: `${incoming.length} new suggestion(s)` });
        setWaitingForSignals(false);
      }
      setCooldown((c) => Math.max(c, 10));
    } catch (e: any) {
      toast({ title: 'Generation failed', description: String(e?.message || e), variant: 'destructive' });
      addLocalFallbackSuggestion('exception');
      setCooldown((c) => Math.max(c, 15));
    } finally {
      setGenerating(false);
    }
  };

  // Auto-generation gating to avoid spamming the Edge Function
  const safeGenerate = async () => {
    const now = Date.now();
    const MIN_INTERVAL_MS = 3 * 60 * 1000; // 3 minutes
    if (now - lastAutoGenRef.current < MIN_INTERVAL_MS) return;
    lastAutoGenRef.current = now;
    await generateWithAI();
  };

  // Kick off automatic generation when there are no active suggestions after initial load
  useEffect(() => {
    if (loading || !streamerId || generating || cooldown > 0) return;
    const active = suggestions.filter(
      (s) => (s as any).status !== 'dismissed' && !dismissedSuggestions.has(s.id)
    );
    if (active.length === 0) {
      safeGenerate();
    }
  }, [loading, streamerId]);

  // Periodic auto-generation using adaptive polling and staleness checks
  useEffect(() => {
    if (!streamerId) return;
    const id = window.setInterval(() => {
      if (generating || cooldown > 0) return;

      const active = suggestions.filter(
        (s) => (s as any).status !== 'dismissed' && !dismissedSuggestions.has(s.id)
      );

      // Determine staleness: newest suggestion older than 10 minutes or not enough active suggestions
      let newestMs = 0;
      for (const s of active) {
        const t = s.created_at ? Date.parse(s.created_at) : 0;
        if (!Number.isNaN(t)) newestMs = Math.max(newestMs, t);
      }
      const TEN_MIN = 10 * 60 * 1000;
      const stale = newestMs === 0 || Date.now() - newestMs > TEN_MIN || active.length < 3;

      if (stale) {
        safeGenerate();
      }
    }, intervalMs);

    return () => window.clearInterval(id);
  }, [streamerId, intervalMs, generating, cooldown, suggestions, dismissedSuggestions]);

  const handleAction = async (suggestionId: string, action: string) => {
    try {
      const s = suggestions.find(x => x.id === suggestionId);
      if (action.toLowerCase().includes('poll') && s) {
        await startPollFromSuggestion(s);
      }
      if (!suggestionId.startsWith('local-') && !suggestionId.startsWith('fallback-')) {
        await supabase.from('ai_suggestions').update({ status: 'acted' }).eq('id', suggestionId);
      }
      setSuggestions(prev => prev.map(ss => ss.id === suggestionId ? { ...ss, status: 'acted' as any } : ss));
      toast({ title: 'Action executed', description: action });
    } catch (e: any) {
      toast({ title: 'Action failed', description: String(e?.message || e) });
    }
  };

  const handleDismiss = async (suggestionId: string) => {
    try {
      if (!suggestionId.startsWith('local-') && !suggestionId.startsWith('fallback-')) {
        await supabase.from('ai_suggestions').update({ status: 'dismissed' }).eq('id', suggestionId);
      }
      setDismissedSuggestions(prev => new Set([...prev, suggestionId]));
    } catch (_) {}
  };

  const dismissAll = async () => {
    try {
      if (!streamerId) return;
      await supabase
        .from('ai_suggestions')
        .update({ status: 'dismissed' })
        .eq('streamer_id', streamerId)
        .eq('status', 'active');
      setSuggestions(prev => prev.map(s => ({ ...s, status: 'dismissed' as any })));
      toast({ title: 'All suggestions dismissed' });
    } catch (e) {
      toast({ title: 'Failed to dismiss all', description: String((e as any)?.message || e) });
    }
  };

  const activeSuggestions = suggestions
    .filter(s => (s as any).status !== 'dismissed' && !dismissedSuggestions.has(s.id))
    .filter(s => (typeFilter === 'all' || s.type === typeFilter) && (priorityFilter === 'all' || s.priority === priorityFilter))
    .filter(s => !dataBackedOnly || (Array.isArray((s as any).metadata?.signals) && (s as any).metadata!.signals!.length > 0 && !(s as any).metadata?.fallback));

  return (
    <Card className="card-gaming overflow-hidden border-2 border-primary/20 bg-gradient-to-br from-background via-background to-primary/5">
      <CardHeader className="relative">
        <div className="absolute inset-0 bg-gradient-to-r from-primary/10 via-accent/5 to-transparent opacity-50"></div>
        <CardTitle className="relative flex items-center gap-3 text-lg font-bold">
          <div className="p-2 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 animate-pulse">
            <Zap className="w-5 h-5 text-primary animate-scale-in" />
          </div>
          <h2 id="ai-engagement-heading" className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            AI Engagement Assistant
          </h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6 relative">
        {waitingForSignals && (
          <Alert className="border-accent/40 bg-accent/10 animate-fade-in">
            <AlertTitle>Waiting for live signals</AlertTitle>
            <AlertDescription>Send a few chat messages or trigger a reward to generate data-backed suggestions.</AlertDescription>
          </Alert>
        )}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between animate-fade-in">
          <div className="flex flex-wrap items-center gap-2">
            {(['all','engagement','content','interaction','timing'] as const).map((t, index) => {
              const selected = typeFilter === t;
              return (
                <Badge
                  key={t}
                  role="button"
                  tabIndex={0}
                  onClick={() => setTypeFilter(t)}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setTypeFilter(t)}
                  aria-pressed={selected}
                  className={`cursor-pointer rounded-full px-4 py-2 text-xs border transition-all duration-300 flex-shrink-0 hover-scale animate-fade-in ${selected 
                    ? 'bg-gradient-to-r from-primary/20 to-accent/20 text-foreground border-primary/50 shadow-lg shadow-primary/20' 
                    : 'bg-secondary/30 text-foreground border-border/50 hover:bg-secondary/50 hover:border-primary/30 hover:shadow-md'
                  }`}
                  style={{ animationDelay: `${index * 100}ms` }}
                >
                  {t === 'all' ? 'All' : t.charAt(0).toUpperCase() + t.slice(1)}
                </Badge>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(['all','high','medium','low'] as const).map((p, index) => {
              const selected = priorityFilter === p;
              return (
                <Badge
                  key={p}
                  role="button"
                  tabIndex={0}
                  onClick={() => setPriorityFilter(p)}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setPriorityFilter(p)}
                  aria-pressed={selected}
                  className={`cursor-pointer rounded-full px-4 py-2 text-xs border transition-all duration-300 flex-shrink-0 hover-scale animate-fade-in ${selected 
                    ? 'bg-gradient-to-r from-primary/20 to-accent/20 text-foreground border-primary/50 shadow-lg shadow-primary/20' 
                    : 'bg-secondary/30 text-foreground border-border/50 hover:bg-secondary/50 hover:border-primary/30 hover:shadow-md'
                  }`}
                  style={{ animationDelay: `${(index + 5) * 100}ms` }}
                >
                  {p.charAt(0).toUpperCase() + p.slice(1)}
                </Badge>
              );
            })}
            <div className="mx-2 h-6 w-px bg-border/60" aria-hidden="true" />
            <div className="flex items-center gap-2 pr-2">
              <Switch id="auto-faq" checked={autoFaqEnabled} onCheckedChange={setAutoFaqEnabled} />
              <label htmlFor="auto-faq" className="text-xs text-muted-foreground">Auto-responses</label>
            </div>
            <div className="flex items-center gap-2 pr-2">
              <Switch id="data-only" checked={dataBackedOnly} onCheckedChange={setDataBackedOnly} />
              <label htmlFor="data-only" className="text-xs text-muted-foreground">Data-backed only</label>
            </div>
            <div className="flex items-center gap-2 pr-2">
              <Switch id="allow-fallbacks" checked={allowFallbacks} onCheckedChange={setAllowFallbacks} />
              <label htmlFor="allow-fallbacks" className="text-xs text-muted-foreground">Allow fallbacks</label>
            </div>
            <Badge
              className="flex-shrink-0 animate-fade-in bg-gradient-to-r from-primary/10 to-accent/10 border-primary/30"
              style={{ animationDelay: '700ms' }}
            >
              Auto mode: On
            </Badge>
            <GamingButton 
              size="sm" 
              variant="outline" 
              onClick={simulateHypeSpike} 
              className="flex-shrink-0 hover-scale animate-fade-in border-accent/30 hover:bg-accent/10"
              style={{ animationDelay: '800ms' }}
            >
              <Flame className="w-4 h-4 mr-2" /> Simulate Hype Spike
            </GamingButton>
            <GamingButton
              size="sm"
              variant="default"
              onClick={generateWithAI}
              disabled={generating || cooldown > 0}
              className="flex-shrink-0 hover-scale animate-fade-in"
              style={{ animationDelay: '850ms' }}
            >
              <Zap className="w-4 h-4 mr-2" /> {generating ? 'Generating…' : cooldown > 0 ? `Generate (${cooldown})` : 'Generate'}
            </GamingButton>
            <GamingButton 
              size="sm" 
              variant="outline" 
              onClick={dismissAll} 
              className="flex-shrink-0 hover-scale animate-fade-in border-primary/30 hover:bg-primary/10"
              style={{ animationDelay: '900ms' }}
            >
              Mark all read
            </GamingButton>
          </div>
        </div>
        
        {loading ? (
          <div className="space-y-4 animate-fade-in">
            {[1,2,3].map((i) => (
              <div 
                key={i} 
                className="p-6 rounded-xl bg-gradient-to-br from-muted/20 to-muted/40 border border-border/50 animate-pulse"
                style={{ animationDelay: `${i * 200}ms` }}
              >
                <div className="flex items-start gap-4">
                  <Skeleton className="h-10 w-10 rounded-xl bg-gradient-to-br from-primary/20 to-accent/20" />
                  <div className="flex-1 space-y-3">
                    <Skeleton className="h-5 w-48 bg-gradient-to-r from-muted to-muted/50" />
                    <Skeleton className="h-4 w-full bg-gradient-to-r from-muted to-muted/50" />
                    <Skeleton className="h-4 w-5/6 bg-gradient-to-r from-muted to-muted/50" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : activeSuggestions.length === 0 ? (
          <div className="text-center text-muted-foreground py-12 animate-fade-in">
            <div className="relative mb-6">
              <div className="absolute inset-0 bg-gradient-to-r from-primary/10 to-accent/10 rounded-full blur-xl"></div>
              <div className="relative p-4 rounded-full bg-gradient-to-br from-muted/30 to-muted/50 border border-border/50 w-fit mx-auto">
                <Lightbulb className="w-8 h-8 opacity-60 animate-pulse" />
              </div>
            </div>
            <p className="text-lg font-medium mb-2">No suggestions at the moment</p>
            <p className="text-sm opacity-75">AI is monitoring your stream for engagement opportunities...</p>
          </div>
        ) : (
          <div className="space-y-4">
            {activeSuggestions.map((suggestion, index) => (
              <div 
                key={suggestion.id}
                className="p-6 rounded-xl bg-gradient-to-br from-muted/20 via-muted/30 to-muted/40 border border-border/50 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/10 transition-all duration-300 animate-fade-in hover-scale group"
                style={{ animationDelay: `${index * 150}ms` }}
              >
                <div className="flex items-start gap-4">
                  <div className="p-3 rounded-xl bg-gradient-to-br from-accent/20 to-primary/20 border border-accent/20 group-hover:shadow-md transition-all duration-300">
                    {getTypeIcon(suggestion.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-3 mb-3">
                      <h3 className="font-semibold text-base group-hover:text-primary transition-colors duration-300">
                        {suggestion.title}
                      </h3>
                      <Badge 
                        variant={getPriorityColor(suggestion.priority)} 
                        className="text-xs font-medium px-3 py-1 animate-scale-in"
                      >
                        {suggestion.priority}
                      </Badge>
                      <Badge 
                        variant="outline" 
                        className="text-xs px-3 py-1 border-accent/30 text-accent animate-scale-in"
                      >
                        {(suggestion.confidence * 100).toFixed(0)}% confidence
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground mb-2 leading-relaxed">
                      {suggestion.description}
                    </p>
                    {Array.isArray((suggestion as any).metadata?.signals) && (suggestion as any).metadata!.signals!.length > 0 && (
                      <div className="mb-4 flex flex-wrap gap-2">
                        {(suggestion as any).metadata!.signals!.slice(0,6).map((sig: string, i: number) => (
                          <Badge key={i} variant="outline" className="text-xs border-primary/30">
                            {sig}
                          </Badge>
                        ))}
                      </div>
                    )}
                    <div className="flex gap-3">
                      <GamingButton 
                        size="sm" 
                        variant="accent"
                        onClick={() => handleAction(suggestion.id, suggestion.action)}
                        className="hover-scale shadow-lg shadow-accent/20 hover:shadow-accent/30 transition-all duration-300"
                      >
                        {suggestion.action}
                      </GamingButton>
                      <GamingButton 
                        size="sm" 
                        variant="ghost"
                        onClick={() => handleDismiss(suggestion.id)}
                        className="hover-scale hover:bg-muted/50 transition-all duration-300"
                      >
                        Dismiss
                      </GamingButton>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
