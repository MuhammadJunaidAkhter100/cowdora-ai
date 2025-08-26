import React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sparkles, Play, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

export const HeroContent: React.FC = () => {
  return (
    <div className="text-center lg:text-left">
      <Badge className="mb-6 px-4 py-2 bg-gradient-to-r from-primary/20 to-accent/20 text-foreground border-primary/30 hover:bg-primary/30 transition-all duration-300 animate-fade-in">
        <Sparkles className="h-4 w-4 mr-2 animate-pulse" />
        AI-Powered Stream Engagement
      </Badge>
      
      <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold leading-tight animate-fade-in">
        Turn viewers into{" "}
        <span className="bg-gradient-to-r from-primary via-accent to-success bg-clip-text text-transparent animate-pulse">
          engaged fans
        </span>
      </h1>
      
      <p className="mt-6 text-xl md:text-2xl text-muted-foreground max-w-2xl lg:max-w-none animate-fade-in" style={{
        animationDelay: '0.2s'
      }}>
        Crowdora's AI engine detects audience sentiment and suggests the perfect polls, prompts, and responses to keep your stream buzzing with engagement.
      </p>
      
      <div className="mt-10 flex flex-col sm:flex-row gap-4 justify-center lg:justify-start animate-fade-in" style={{
        animationDelay: '0.4s'
      }}>
        <Button asChild size="lg" className="text-lg px-8 py-6 shadow-2xl shadow-primary/40 hover:shadow-primary/60 transition-all duration-300 group hover-scale">
          <Link to="/auth" className="flex items-center gap-2">
            <Play className="h-5 w-5 group-hover:scale-110 transition-transform" />
            Start engaging now
            <ArrowRight className="h-5 w-5 group-hover:translate-x-1 transition-transform" />
          </Link>
        </Button>
        <Button asChild variant="outline" size="lg" className="text-lg px-8 py-6 border-primary/30 hover:bg-primary/10 transition-all duration-300 hover-scale">
          <Link to="/dashboard">Live Demo</Link>
        </Button>
      </div>
    </div>
  );
};