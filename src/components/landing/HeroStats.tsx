import React from "react";

interface StatItem {
  value: string;
  label: string;
}

const stats: StatItem[] = [
  {
    value: "500+",
    label: "Active Streamers"
  },
  {
    value: "50K+",
    label: "Polls Created"
  },
  {
    value: "99.9%",
    label: "Uptime"
  },
  {
    value: "<30ms",
    label: "Real-time Updates"
  }
];

export const HeroStats: React.FC = () => {
  return (
    <div className="mt-16 w-full max-w-4xl mx-auto px-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center animate-fade-in" style={{
        animationDelay: '0.8s'
      }}>
        {stats.map((stat, i) => (
          <div key={i} className="bg-card/80 backdrop-blur-sm rounded-xl p-4 border border-border/30 shadow-lg">
            <div className="text-2xl md:text-3xl font-bold text-primary">{stat.value}</div>
            <div className="text-sm text-muted-foreground mt-1">{stat.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
};