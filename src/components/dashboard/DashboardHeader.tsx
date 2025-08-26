import React from 'react';
import { Badge } from '@/components/ui/badge';
import { GamingButton } from '@/components/ui/gaming-button';
import { Switch } from '@/components/ui/switch';
import { Zap, AlertTriangle } from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface DashboardHeaderProps {
  isLive: boolean;
  twitchConnected: boolean;
  fetching: boolean;
  focusMode: boolean;
  onFocusModeChange: (enabled: boolean) => void;
  onTwitchConnect: () => void;
  onRefreshData: () => void;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  isLive,
  twitchConnected,
  fetching,
  focusMode,
  onFocusModeChange,
  onTwitchConnect,
  onRefreshData
}) => {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-background via-background to-primary/5 border-2 border-primary/20 p-6 animate-fade-in">
      <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-accent/3 to-transparent opacity-60"></div>
      
      <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-3">
          <h1 className="text-4xl lg:text-5xl font-bold bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent animate-fade-in">
            Crowdora Dashboard
          </h1>
          <p className="text-muted-foreground text-lg max-w-2xl animate-fade-in" style={{ animationDelay: '200ms' }}>
            Real-time analytics and AI-powered engagement tools for streamers
          </p>
        </div>
        
        <div className="flex flex-wrap items-center gap-4 animate-fade-in" style={{ animationDelay: '400ms' }}>
          {/* Focus Mode Toggle */}
          <div className="flex items-center gap-3 p-3 rounded-xl bg-gradient-to-r from-muted/30 to-muted/40 border border-border/50">
            <Switch
              checked={focusMode}
              onCheckedChange={onFocusModeChange}
              aria-label="Toggle Focus Mode"
            />
            <span className="text-sm font-medium text-foreground">Focus Mode</span>
          </div>

          {/* Live Status Badge */}
          <Badge 
            variant={isLive ? "default" : "secondary"} 
            className={`px-4 py-2 text-sm font-semibold ${
              isLive ? 'bg-success/10 text-success border-success/30 animate-pulse' : ''
            }`}
          >
            <div className={`w-2 h-2 rounded-full mr-2 ${
              isLive ? 'bg-success animate-pulse' : 'bg-muted-foreground'
            }`} />
            {isLive ? 'LIVE' : 'OFFLINE'}
          </Badge>

          {/* Twitch Connect Button */}
          <GamingButton
            variant={twitchConnected ? "outline" : "gaming"}
            disabled={twitchConnected}
            onClick={onTwitchConnect}
            className="hover-scale"
          >
            {twitchConnected ? (
              <>
                <div className="w-2 h-2 bg-success rounded-full mr-2 animate-pulse" />
                Twitch Connected
              </>
            ) : (
              'Connect Twitch'
            )}
          </GamingButton>

          {/* Sync Button */}
          <GamingButton 
            variant="accent" 
            onClick={onRefreshData} 
            disabled={fetching}
            className="hover-scale"
          >
            <Zap className="w-4 h-4 mr-2" />
            {fetching ? 'Syncing…' : 'Sync Data'}
          </GamingButton>
        </div>
      </div>
    </div>
  );
};