import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertTriangle } from 'lucide-react';

interface DashboardLayoutProps {
  children: React.ReactNode;
  twitchConnected: boolean;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  children,
  twitchConnected
}) => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background/95 to-primary/5">
      <div className="max-w-7xl mx-auto p-6 space-y-8">
        {children}
        
        {/* Getting Started Notice */}
        {!twitchConnected && (
          <Card className="card-gaming border-2 border-warning/40 bg-gradient-to-br from-background via-background to-warning/5 animate-fade-in">
            <CardHeader className="relative">
              <div className="absolute inset-0 bg-gradient-to-r from-warning/10 via-warning/5 to-transparent opacity-50"></div>
              <CardTitle className="relative flex items-center gap-3 text-lg font-bold">
                <div className="p-2 rounded-full bg-gradient-to-br from-warning/20 to-warning/30 animate-pulse">
                  <AlertTriangle className="w-5 h-5 text-warning" />
                </div>
                <span className="bg-gradient-to-r from-warning to-accent bg-clip-text text-transparent">
                  Getting Started: Connect Twitch
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="relative space-y-4">
              <p className="text-muted-foreground">
                Link your Twitch account to sync live status, viewers, and chat data for real-time analytics.
              </p>
              <div className="p-4 rounded-xl bg-gradient-to-r from-muted/30 to-muted/40 border border-border/50">
                <h4 className="font-semibold text-sm text-foreground mb-3">Quick Setup:</h4>
                <ol className="list-decimal list-inside text-sm space-y-2 text-muted-foreground">
                  <li>Click the "Connect Twitch" button in the header above</li>
                  <li>Authorize Crowdora in the popup window that opens</li>
                  <li>Use "Sync Data" anytime to refresh your stream information</li>
                  <li>Start streaming and watch your analytics come to life!</li>
                </ol>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};