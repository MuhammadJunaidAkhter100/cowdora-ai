import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Users, Heart, TrendingUp, MessageCircle } from 'lucide-react';

interface LiveStatsGridProps {
  currentViewers: number;
  sentimentScore: number;
  engagementRate: number;
  messagesPerMinute: number;
}

export const LiveStatsGrid: React.FC<LiveStatsGridProps> = ({
  currentViewers,
  sentimentScore,
  engagementRate,
  messagesPerMinute
}) => {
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

  const stats = [
    {
      title: 'Live Viewers',
      value: currentViewers.toLocaleString(),
      icon: Users,
      color: 'primary',
      gradient: 'from-primary/20 to-primary/30',
      bgGradient: 'from-background via-background to-primary/5',
      border: 'border-primary/20',
      shadow: 'shadow-primary/20',
      delay: '0ms'
    },
    {
      title: 'Chat Sentiment',
      value: (
        <div className="flex items-center gap-3">
          <span className={`text-2xl font-bold ${getSentimentColor(sentimentScore)}`}>
            {(sentimentScore * 100).toFixed(0)}%
          </span>
          <span className="text-2xl animate-bounce">{getSentimentEmoji(sentimentScore)}</span>
        </div>
      ),
      icon: Heart,
      color: 'accent',
      gradient: 'from-accent/20 to-accent/30',
      bgGradient: 'from-background via-background to-accent/5',
      border: 'border-accent/20',
      shadow: 'shadow-accent/20',
      delay: '100ms'
    },
    {
      title: 'Engagement Rate',
      value: `${engagementRate.toFixed(1)}%`,
      icon: TrendingUp,
      color: 'success',
      gradient: 'from-success/20 to-success/30',
      bgGradient: 'from-background via-background to-success/5',
      border: 'border-success/20',
      shadow: 'shadow-success/20',
      delay: '200ms'
    },
    {
      title: 'Messages/Min',
      value: messagesPerMinute.toString(),
      icon: MessageCircle,
      color: 'warning',
      gradient: 'from-warning/20 to-warning/30',
      bgGradient: 'from-background via-background to-warning/5',
      border: 'border-warning/20',
      shadow: 'shadow-warning/20',
      delay: '300ms'
    }
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
      {stats.map((stat, index) => {
        const Icon = stat.icon;
        return (
          <Card 
            key={stat.title}
            className={`card-gaming overflow-hidden border-2 ${stat.border} bg-gradient-to-br ${stat.bgGradient} animate-fade-in hover-scale group transition-all duration-300`}
            style={{ animationDelay: stat.delay }}
          >
            <CardContent className="p-6 relative">
              {/* Background Gradient Overlay */}
              <div className={`absolute inset-0 bg-gradient-to-br from-${stat.color}/10 to-transparent opacity-50 group-hover:opacity-70 transition-opacity duration-300`}></div>
              
              {/* Content */}
              <div className="relative flex items-center gap-4">
                {/* Icon */}
                <div className={`p-3 rounded-xl bg-gradient-to-br ${stat.gradient} shadow-lg ${stat.shadow} group-hover:shadow-${stat.color}/30 transition-all duration-300 animate-pulse`}>
                  <Icon className={`w-6 h-6 text-${stat.color}`} />
                </div>
                
                {/* Stats */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-muted-foreground mb-1 truncate">
                    {stat.title}
                  </p>
                  <div className="text-2xl font-bold">
                    {typeof stat.value === 'string' ? (
                      <span className={`bg-gradient-to-r from-${stat.color} to-accent bg-clip-text text-transparent`}>
                        {stat.value}
                      </span>
                    ) : (
                      stat.value
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
};