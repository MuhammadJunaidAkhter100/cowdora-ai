import React, { useState, useEffect, useRef } from 'react';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Heart, ThumbsUp, Star, AlertTriangle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';

interface ChatMessage {
  id: string;
  username: string;
  message: string;
  timestamp: Date;
  sentiment: 'positive' | 'neutral' | 'negative';
  badges: string[];
}


const sentimentAnalysis = (message: string): 'positive' | 'neutral' | 'negative' => {
  const positiveWords = ['amazing', 'love', 'great', 'awesome', 'perfect', 'incredible', 'hilarious', 'favorite', 'friendly'];
  const negativeWords = ['bad', 'worst', 'hate', 'terrible', 'awful', 'boring'];
  
  const lowerMessage = message.toLowerCase();
  const hasPositive = positiveWords.some(word => lowerMessage.includes(word));
  const hasNegative = negativeWords.some(word => lowerMessage.includes(word));
  
  if (hasPositive && !hasNegative) return 'positive';
  if (hasNegative && !hasPositive) return 'negative';
  return 'neutral';
};

export const LiveChat = ({ roomKey }: { roomKey?: string }) => {
  const { toast } = useToast();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [autoScroll, setAutoScroll] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'disconnected' | 'error'>('connecting');
  const wsRef = useRef<WebSocket | null>(null);
  const lastToastAtRef = useRef(0);
  const suggestQueueRef = useRef<string[]>([]);
  const toastTimerRef = useRef<number | null>(null);
  const connectTimeoutRef = useRef<number | null>(null);
  const presenceChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const [presenceCount, setPresenceCount] = useState(0);
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    // simulator removed
    let closed = false;

    const startSimulator = () => {
      // Removed mock fallback: mark disconnected and stop loading
      setConnectionStatus('disconnected');
      setIsLoading(false);
    };

    const connect = async () => {
      try {
        setConnectionStatus('connecting');
        setIsLoading(true);
        
        // Set connection timeout
        connectTimeoutRef.current = window.setTimeout(() => {
          if (connectionStatus === 'connecting') {
            setConnectionStatus('disconnected');
            setIsLoading(false);
          }
        }, 5000);
        
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        if (!token) {
          setConnectionStatus('disconnected');
          setIsLoading(false);
          return;
        }
        const ws = new WebSocket(`wss://uzpcizqamedncddsluqo.functions.supabase.co/functions/v1/twitch-chat-relay?access_token=${encodeURIComponent(token)}`);
        wsRef.current = ws;
        ws.onopen = () => {
          if (connectTimeoutRef.current) {
            clearTimeout(connectTimeoutRef.current);
            connectTimeoutRef.current = null;
          }
          setConnectionStatus('connected');
          setIsLoading(false);
          toast({ title: 'Twitch chat connected' });
        };
        ws.onmessage = (ev) => {
          try {
            const payload = JSON.parse(ev.data);
            if (payload?.type === 'chat.message') {
              const id = payload.id || `ws-${payload.ts}-${Math.random().toString(36).slice(2,8)}`;
              const msg: ChatMessage = {
                id,
                username: payload.username || 'unknown',
                message: payload.message || '',
                timestamp: new Date(payload.ts || Date.now()),
                sentiment: sentimentAnalysis(payload.message || ''), // placeholder until analysis arrives
                badges: Array.isArray(payload.badges) ? payload.badges : [],
              };
              setMessages(prev => [...prev.slice(-99), msg]);
            } else if (payload?.type === 'chat.message.analysis') {
              setMessages(prev => prev.map(m => m.id === payload.id
                ? { ...m, sentiment: (payload.sentiment_label || 'neutral') as ChatMessage['sentiment'] }
                : m
              ));
            } else if (payload?.type === 'ai.suggestion') {
              const conf = typeof payload.confidence === 'number' ? Math.round(payload.confidence * 100) : undefined;
              const text = `${payload.text}${conf !== undefined ? ` (confidence ${conf}%)` : ''}`;
              const now = Date.now();
              const title = payload.kind === 'drop' ? 'Sentiment drop detected' : 'Sentiment spike detected';

              if (now - lastToastAtRef.current < 5000) {
                // batch within 5s window
                suggestQueueRef.current.push(text);
                if (!toastTimerRef.current) {
                  toastTimerRef.current = window.setTimeout(() => {
                    const merged = suggestQueueRef.current.splice(0).join(' • ');
                    toast({ title: 'AI insights', description: merged });
                    lastToastAtRef.current = Date.now();
                    toastTimerRef.current = null;
                  }, 3000);
                }
              } else {
                toast({ title, description: text });
                lastToastAtRef.current = now;
              }
            }
          } catch (e) {
            console.warn('Relay non-JSON message', e);
          }
        };
        ws.onerror = () => {
          if (connectTimeoutRef.current) {
            clearTimeout(connectTimeoutRef.current);
            connectTimeoutRef.current = null;
          }
          if (!closed) {
            setConnectionStatus('error');
            setIsLoading(false);
            toast({ title: 'Chat error', description: 'Unable to connect to Twitch chat.', variant: 'destructive' });
          }
        };
        ws.onclose = () => {
          if (connectTimeoutRef.current) {
            clearTimeout(connectTimeoutRef.current);
            connectTimeoutRef.current = null;
          }
          if (!closed) {
            setConnectionStatus('disconnected');
            toast({ title: 'Twitch chat disconnected' });
          }
        };
      } catch (e: any) {
        console.error('WS connect failed', e);
        startSimulator();
      }
    };

    connect();

    // Presence channel for chat viewers
    (async () => {
      try {
        const { data: u } = await supabase.auth.getUser();
        const uid = u?.user?.id || 'anonymous';
        const room = supabase.channel(`chat-presence:${roomKey || 'global'}`, { config: { presence: { key: uid } } });
        room
          .on('presence', { event: 'sync' }, () => {
            const state = room.presenceState() as Record<string, any[]>;
            const count = Object.values(state).reduce((sum, arr: any) => sum + (Array.isArray(arr) ? arr.length : 0), 0);
            setPresenceCount(count);
          });
        room.subscribe(async (status) => {
          if (status === 'SUBSCRIBED') {
            await room.track({ user: uid, online_at: new Date().toISOString() });
          }
        });
        presenceChannelRef.current = room;
      } catch (_) {}
    })();

    return () => {
      closed = true;
      if (connectTimeoutRef.current) {
        clearTimeout(connectTimeoutRef.current);
        connectTimeoutRef.current = null;
      }
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) wsRef.current.close();
      
      if (toastTimerRef.current) { clearTimeout(toastTimerRef.current); toastTimerRef.current = null; }
      if (presenceChannelRef.current) { supabase.removeChannel(presenceChannelRef.current); presenceChannelRef.current = null; }
    };
  }, [roomKey]);

  useEffect(() => {
    if (!autoScroll) return;
    const viewport = scrollAreaRef.current?.querySelector('[data-radix-scroll-area-viewport]') as HTMLElement | null;
    if (viewport) {
      viewport.scrollTo({ top: viewport.scrollHeight, behavior: 'smooth' });
    }
  }, [messages, autoScroll]);

  const getSentimentIcon = (sentiment: string) => {
    switch (sentiment) {
      case 'positive':
        return <Heart className="w-3 h-3 text-success" />;
      case 'negative':
        return <AlertTriangle className="w-3 h-3 text-destructive" />;
      default:
        return <ThumbsUp className="w-3 h-3 text-muted-foreground" />;
    }
  };

  const getSentimentColor = (sentiment: string) => {
    switch (sentiment) {
      case 'positive':
        return 'border-l-success';
      case 'negative':
        return 'border-l-destructive';
      default:
        return 'border-l-muted';
    }
  };

  return (
    <section aria-labelledby="chat-heading" className="animate-fade-in">
      <h3 id="chat-heading" className="sr-only">Live Chat Messages</h3>
      <div className="h-80 overflow-hidden flex flex-col">
        <div className="flex items-center justify-between mb-4 p-3 bg-gradient-to-r from-muted/20 via-muted/30 to-muted/20 rounded-xl border border-border/50 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold text-foreground">Chat Stream</span>
            <Badge 
              variant={connectionStatus === 'connected' ? 'default' : connectionStatus === 'error' ? 'destructive' : 'secondary'}
              className="text-xs px-3 py-1 font-medium animate-pulse"
            >
              {connectionStatus === 'connecting' && 'Connecting...'}
              {connectionStatus === 'connected' && '🔴 Live'}
              {connectionStatus === 'disconnected' && '🔌 Disconnected'}
              {connectionStatus === 'error' && '⚠️ Error'}
            </Badge>
            <Badge variant="outline" className="text-xs px-3 py-1">{presenceCount} online</Badge>
          </div>
          <button
            type="button"
            onClick={() => setAutoScroll((v) => !v)}
            aria-label={autoScroll ? "Pause auto-scroll" : "Resume auto-scroll"}
            aria-pressed={!autoScroll}
            className="text-xs text-muted-foreground hover:text-foreground p-2 rounded-lg hover:bg-muted/30 transition-all duration-200 border border-transparent hover:border-border/50"
          >
            Auto-scroll: {autoScroll ? "On" : "Off"}
          </button>
        </div>
        <ScrollArea 
          ref={scrollAreaRef}
          className="flex-1 rounded-xl border border-border/30 bg-gradient-to-b from-card to-card/50 backdrop-blur-sm"
          role="log"
          aria-live="polite"
          aria-label="Chat messages"
        >
          <div className="space-y-3 p-3">
            {isLoading ? (
              <>
                <div className="flex items-center justify-center h-32">
                  <div className="text-center">
                    <div className="animate-pulse text-muted-foreground mb-3 font-medium">
                      {connectionStatus === 'connecting' ? 'Connecting to chat...' : 'Loading messages...'}
                    </div>
                    <div className="flex justify-center">
                      <div className="animate-spin h-8 w-8 border-3 border-primary border-t-transparent rounded-full shadow-lg shadow-primary/20"></div>
                    </div>
                  </div>
                </div>
                {[...Array(3)].map((_, i) => (
                  <div 
                    key={i} 
                    className="p-4 rounded-xl bg-gradient-to-r from-muted/20 to-muted/40 border border-border/30 opacity-60 animate-pulse"
                    style={{ animationDelay: `${i * 200}ms` }}
                  >
                    <div className="flex items-start gap-3">
                      <Skeleton className="h-4 w-28 bg-gradient-to-r from-muted to-muted/70" />
                      <Skeleton className="h-3 w-2/3 bg-gradient-to-r from-muted to-muted/70" />
                    </div>
                  </div>
                ))}
              </>
            ) : messages.length === 0 ? (
              <>
                <div className="flex items-center justify-center h-32">
                  <div className="text-center text-muted-foreground">
                    <div className="mb-3 font-medium">No messages yet</div>
                    <div className="text-sm opacity-75">Waiting for chat activity...</div>
                  </div>
                </div>
              </>
            ) : (
              <>
                {messages.map((msg, index) => (
                  <div 
                    key={msg.id} 
                    className={`p-4 rounded-xl bg-gradient-to-r from-muted/30 to-muted/50 border-l-4 ${getSentimentColor(msg.sentiment)} transition-all duration-300 hover:bg-gradient-to-r hover:from-muted/40 hover:to-muted/60 hover:shadow-md hover:shadow-primary/10 animate-fade-in hover-scale group`}
                    role="article"
                    aria-label={`Message from ${msg.username} at ${msg.timestamp.toLocaleTimeString()}`}
                    style={{ animationDelay: `${index * 50}ms` }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="font-semibold text-sm text-primary group-hover:text-primary/80 transition-colors">
                            {msg.username}
                          </span>
                          {msg.badges.includes('subscriber') && (
                            <Badge variant="outline" className="text-xs px-2 py-1 border-accent/30 text-accent animate-scale-in" aria-label="Subscriber">
                              <Star className="w-2 h-2 mr-1" aria-hidden="true" />
                              SUB
                            </Badge>
                          )}
                          {msg.badges.includes('follower') && (
                            <Badge variant="outline" className="text-xs px-2 py-1 border-primary/30 text-primary animate-scale-in" aria-label="Follower">
                              <Heart className="w-2 h-2 mr-1" aria-hidden="true" />
                              FOL
                            </Badge>
                          )}
                          <time 
                            className="text-xs text-muted-foreground"
                            dateTime={msg.timestamp.toISOString()}
                          >
                            {msg.timestamp.toLocaleTimeString()}
                          </time>
                        </div>
                        <p className="text-sm text-foreground break-words leading-relaxed">
                          {msg.message}
                        </p>
                      </div>
                      <div 
                        className="flex-shrink-0 p-1 rounded-lg bg-gradient-to-br from-accent/10 to-primary/10 transition-all duration-300 group-hover:shadow-md"
                        aria-label={`Sentiment: ${msg.sentiment}`}
                      >
                        {getSentimentIcon(msg.sentiment)}
                      </div>
                    </div>
                  </div>
                ))}
              </>
            )}
            <div id="chat-bottom" aria-hidden="true" />
          </div>
        </ScrollArea>
      </div>
    </section>
  );
};