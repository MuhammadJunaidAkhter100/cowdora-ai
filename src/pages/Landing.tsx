import React from "react";
import { Helmet } from "react-helmet-async";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Zap, Users, Trophy, MessageSquare, ShieldCheck, Star, ArrowRight, Play, BarChart3, Bot, Gift, TrendingUp, Brain, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { HeroBackground } from "@/components/landing/HeroBackground";
import { HeroContent } from "@/components/landing/HeroContent";
import { HeroDemo } from "@/components/landing/HeroDemo";
import { HeroStats } from "@/components/landing/HeroStats";
import dashboardMockup from "@/assets/dashboard-mockup.jpg";
import featuresBg from "@/assets/features-bg.jpg";
const Landing: React.FC = () => {
  const canonical = typeof window !== "undefined" ? `${window.location.origin}/` : "/";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Crowdora",
    applicationCategory: "EntertainmentApplication",
    operatingSystem: "Web",
    description: "Engage your live stream audience with AI tools, leaderboards, polls and rewards.",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD"
    }
  };
  const features = [{
    icon: <Bot className="h-6 w-6" aria-hidden="true" />,
    title: "AI Engagement Engine",
    desc: "Smart suggestions detect sentiment spikes and auto-generate polls to keep your audience engaged.",
    color: "text-primary",
    highlight: true
  }, {
    icon: <MessageSquare className="h-6 w-6" aria-hidden="true" />,
    title: "Live Interactive Polls",
    desc: "Create instant polls with real-time results and viewer participation tracking.",
    color: "text-accent"
  }, {
    icon: <Trophy className="h-6 w-6" aria-hidden="true" />,
    title: "Gamified Leaderboards",
    desc: "Reward loyal viewers with points and showcase top fans with dynamic rankings.",
    color: "text-success"
  }, {
    icon: <Brain className="h-6 w-6" aria-hidden="true" />,
    title: "Smart Auto-Responses",
    desc: "AI-powered FAQ handling and proactive chat engagement based on stream context.",
    color: "text-warning"
  }, {
    icon: <BarChart3 className="h-6 w-6" aria-hidden="true" />,
    title: "Real-time Analytics",
    desc: "Track sentiment, engagement patterns, and viewer behavior with live dashboards.",
    color: "text-primary"
  }, {
    icon: <Gift className="h-6 w-6" aria-hidden="true" />,
    title: "Rewards & Achievements",
    desc: "Customizable point systems, badges, and reward redemptions to incentivize participation.",
    color: "text-accent"
  }];
  return <>
      <Helmet>
        <title>Crowdora – AI-Powered Stream Engagement Platform</title>
        <meta name="description" content="Transform your live streams with AI chat, real-time polls, gamified leaderboards, and viewer rewards. Free forever with enterprise features." />
        <link rel="canonical" href={canonical} />
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      </Helmet>

      {/* Navigation */}
      <header role="banner" className="sticky top-0 z-50 w-full border-b bg-background/80 backdrop-blur-md">
        <nav className="mx-auto max-w-7xl flex items-center justify-between px-4 py-3" aria-label="Primary">
          <Link to="/" className="flex items-center gap-2 group">
            <img src="/lovable-uploads/0ee001c9-05bc-47b3-9e73-e7dc7f050b99.png" alt="Crowdora logo" className="h-8 w-8 rounded-lg border border-primary/20 group-hover:shadow-lg group-hover:shadow-primary/25 transition-all duration-300 object-contain bg-background" />
            <span className="font-bold text-xl tracking-tight">Crowdora</span>
          </Link>
          <div className="flex items-center gap-3">
            <Button asChild variant="ghost" size="sm"><Link to="/pricing">Pricing</Link></Button>
            <Button asChild variant="ghost" size="sm"><Link to="/leaderboard">Leaderboard</Link></Button>
            <Button asChild variant="ghost" size="sm"><Link to="/polls">Polls</Link></Button>
            <Button asChild className="shadow-lg shadow-primary/25 hover:shadow-primary/40 transition-shadow">
              <Link to="/auth">Get Started Free</Link>
            </Button>
          </div>
        </nav>
      </header>

      <main>
        {/* Hero Section */}
        <section className="relative overflow-hidden min-h-screen flex items-center">
          <HeroBackground />
          
          <div className="mx-auto max-w-7xl px-4 py-20 grid lg:grid-cols-2 gap-12 items-center">
            <HeroContent />
            <HeroDemo />
          </div>

          <HeroStats />
        </section>

        {/* Features Grid */}
        <section aria-labelledby="features-heading" className="py-20 md:py-32 relative overflow-hidden">
          {/* Background */}
          <div className="absolute inset-0 -z-10">
            <img src={featuresBg} alt="" loading="lazy" className="w-full h-full object-cover opacity-10" />
            <div className="absolute inset-0 bg-gradient-to-br from-card/80 via-background/90 to-card/80" />
          </div>
          
          <div className="mx-auto max-w-7xl px-4">
            <div className="text-center mb-16">
              <Badge className="mb-4 px-4 py-2 bg-accent/10 text-accent border-accent/20">
                <TrendingUp className="h-4 w-4 mr-2" />
                AI-Powered Features
              </Badge>
              <h2 id="features-heading" className="text-3xl md:text-4xl font-bold">
                Everything you need to{" "}
                <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">supercharge engagement</span>
              </h2>
              <p className="mt-4 text-xl text-muted-foreground max-w-2xl mx-auto">
                Smart tools that learn from your audience and adapt to maximize engagement
              </p>
            </div>
            
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {features.map((feature, i) => <Card key={i} className={`group relative overflow-hidden bg-gradient-to-br from-card via-card to-card/80 border-border/50 hover:border-primary/30 transition-all duration-500 hover:shadow-2xl hover:shadow-primary/20 animate-fade-in ${feature.highlight ? 'ring-2 ring-primary/20 hover:ring-primary/40' : ''}`} style={{
              animationDelay: `${i * 0.1}s`
            }}>
                  <CardContent className="p-8 relative z-10">
                    {feature.highlight && <Badge className="absolute top-4 right-4 bg-primary/20 text-primary border-primary/30 text-xs">
                        <Sparkles className="h-3 w-3 mr-1" />
                        New
                      </Badge>}
                    <div className={`inline-flex p-3 rounded-xl bg-gradient-to-br from-background to-muted mb-4 ${feature.color} group-hover:scale-110 transition-all duration-300 shadow-lg`}>
                      {feature.icon}
                    </div>
                    <h3 className="text-xl font-semibold mb-3 group-hover:text-primary transition-colors">{feature.title}</h3>
                    <p className="text-muted-foreground leading-relaxed">{feature.desc}</p>
                  </CardContent>
                  <div className="absolute inset-0 bg-gradient-to-r from-primary/5 to-accent/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                  {feature.highlight && <div className="absolute inset-0 bg-gradient-to-r from-primary/10 to-accent/10 opacity-30" />}
                </Card>)}
            </div>
          </div>
        </section>

        {/* Social Proof / Testimonials */}
        <section className="py-20 md:py-32">
          <div className="mx-auto max-w-7xl px-4">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold mb-4">
                Loved by streamers{" "}
                <span className="text-accent">worldwide</span>
              </h2>
              <p className="text-xl text-muted-foreground">Join thousands of creators boosting their engagement</p>
            </div>
            
            <div className="grid md:grid-cols-3 gap-8">
              {[{
              quote: "The AI suggestions are game-changing! It detects when my chat goes quiet and suggests the perfect poll to re-engage everyone.",
              author: "Sarah K.",
              role: "Gaming Streamer • 50K followers",
              rating: 5,
              highlight: "300% engagement boost"
            }, {
              quote: "Finally, a tool that actually understands streaming. The leaderboard turned my viewers into a real community competing for the top spot.",
              author: "Mike R.",
              role: "Just Chatting Creator • 25K followers",
              rating: 5,
              highlight: "2x repeat viewers"
            }, {
              quote: "Setup took 5 minutes and it's been flawless. The AI knows exactly when to jump in with prompts during slow moments.",
              author: "Alex T.",
              role: "Variety Streamer • 75K followers",
              rating: 5,
              highlight: "Zero maintenance"
            }].map((testimonial, i) => <Card key={i} className="relative bg-gradient-to-br from-card to-card/60 border-border/50 hover:border-primary/20 transition-all duration-300 hover:shadow-xl hover:shadow-primary/10 animate-fade-in hover-scale" style={{
              animationDelay: `${i * 0.2}s`
            }}>
                  <CardContent className="p-8">
                    <Badge className="mb-4 bg-success/10 text-success border-success/20 text-xs">
                      {testimonial.highlight}
                    </Badge>
                    <div className="flex mb-4">
                      {Array.from({
                    length: testimonial.rating
                  }).map((_, j) => <Star key={j} className="h-4 w-4 fill-accent text-accent" />)}
                    </div>
                    <blockquote className="text-foreground mb-6 italic text-lg leading-relaxed">
                      "{testimonial.quote}"
                    </blockquote>
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-primary-foreground font-semibold">
                        {testimonial.author.charAt(0)}
                      </div>
                      <div>
                        <div className="font-semibold">{testimonial.author}</div>
                        <div className="text-sm text-muted-foreground">{testimonial.role}</div>
                      </div>
                    </div>
                  </CardContent>
                </Card>)}
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-20 md:py-32 bg-gradient-to-br from-primary/10 via-background to-accent/10 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-primary/5 to-accent/5" />
          <div className="mx-auto max-w-4xl px-4 text-center relative">
            <h2 className="text-3xl md:text-5xl font-bold mb-6">
              Ready to transform your{" "}
              <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                stream experience?
              </span>
            </h2>
            <p className="text-xl text-muted-foreground mb-10 max-w-2xl mx-auto">
              Join thousands of streamers already using Crowdora to build stronger communities and increase engagement.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4 justify-center mb-8">
              <Button asChild size="lg" className="text-lg px-10 py-6 shadow-2xl shadow-primary/40 hover:shadow-primary/60 transition-all duration-300">
                <Link to="/auth" className="flex items-center gap-2">
                  <Play className="h-5 w-5" />
                  Start Free Today
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="text-lg px-10 py-6 border-primary/30 hover:bg-primary/10">
                <Link to="/dashboard">Explore Dashboard</Link>
              </Button>
            </div>
            
            <p className="text-sm text-muted-foreground">
              No credit card required • Setup in under 5 minutes • Free forever
            </p>
          </div>
        </section>
      </main>

      <footer role="contentinfo" className="border-t bg-card/30">
        <div className="mx-auto max-w-7xl px-4 py-12">
          <div className="grid md:grid-cols-4 gap-8">
            <div className="md:col-span-2">
              <Link to="/" className="flex items-center gap-2 mb-4">
                <div className="h-8 w-8 grid place-items-center rounded-lg bg-gradient-to-br from-primary to-accent text-primary-foreground border border-primary/20" aria-hidden="true">CR</div>
                <span className="font-bold text-xl">Crowdora</span>
              </Link>
              <p className="text-muted-foreground max-w-md mb-4">
                The ultimate platform for stream engagement. Build stronger communities with AI-powered tools.
              </p>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <span>© {new Date().getFullYear()} Crowdora</span>
                <span>•</span>
                <Link to="/auth" className="story-link hover:text-primary transition-colors">Privacy</Link>
                <span>•</span>
                <Link to="/auth" className="story-link hover:text-primary transition-colors">Terms</Link>
              </div>
            </div>
            
            <div>
              <h4 className="font-semibold mb-4">Product</h4>
              <div className="space-y-2 text-sm">
                <Link to="/dashboard" className="block text-muted-foreground hover:text-primary transition-colors">Dashboard</Link>
                <Link to="/polls" className="block text-muted-foreground hover:text-primary transition-colors">Polls</Link>
                <Link to="/leaderboard" className="block text-muted-foreground hover:text-primary transition-colors">Leaderboard</Link>
                <Link to="/ai" className="block text-muted-foreground hover:text-primary transition-colors">AI Features</Link>
              </div>
            </div>
            
            <div>
              <h4 className="font-semibold mb-4">Resources</h4>
              <div className="space-y-2 text-sm">
                <Link to="/auth" className="block text-muted-foreground hover:text-primary transition-colors">Help Center</Link>
                <Link to="/auth" className="block text-muted-foreground hover:text-primary transition-colors">Documentation</Link>
                <Link to="/auth" className="block text-muted-foreground hover:text-primary transition-colors">Community</Link>
                <Link to="/auth" className="block text-muted-foreground hover:text-primary transition-colors">Status</Link>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </>;
};
export default Landing;