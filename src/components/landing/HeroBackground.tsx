import React from "react";
import heroImage from "@/assets/hero-streaming.jpg";

export const HeroBackground: React.FC = () => {
  return (
    <>
      {/* Background Image */}
      <div className="absolute inset-0 -z-20">
        <img src={heroImage} alt="Stream engagement platform" className="w-full h-full object-cover opacity-20" />
        <div className="absolute inset-0 bg-gradient-to-br from-primary/30 via-background/80 to-accent/20" />
      </div>
      
      {/* Animated Background Elements */}
      <div className="absolute inset-0 -z-10">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/20 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-accent/20 rounded-full blur-3xl animate-pulse" style={{
          animationDelay: '2s'
        }} />
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-gradient-to-r from-primary/10 to-accent/10 rounded-full blur-3xl animate-pulse" style={{
          animationDelay: '4s'
        }} />
      </div>
    </>
  );
};