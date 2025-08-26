import React from "react";
import { Card } from "@/components/ui/card";

export const HeroDemo: React.FC = () => {
  return (
    <div className="relative animate-fade-in" style={{
      animationDelay: '0.6s'
    }}>
      <Card className="relative overflow-hidden bg-card/80 backdrop-blur border border-border/50 shadow-2xl shadow-primary/20 ring-1 ring-primary/10">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-background/0 to-accent/10 pointer-events-none" aria-hidden="true" />
      </Card>

      {/* Floating Stats */}
      <div className="absolute -top-4 left-0 md:-top-6 md:-left-6 z-10">
        
      </div>
      <div className="absolute -bottom-4 right-0 md:-bottom-6 md:-right-6 z-10">
        
      </div>
    </div>
  );
};