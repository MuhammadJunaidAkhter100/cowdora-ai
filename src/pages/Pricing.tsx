import React from "react";
import { Helmet } from "react-helmet-async";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Check, Star, Zap, Crown, Users, MessageSquare, BarChart3, Bot, Gift, Sparkles, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

const Pricing: React.FC = () => {
  const plans = [
    {
      name: "Community",
      price: "Free",
      period: "forever",
      description: "Perfect for new streamers getting started",
      target: "0-100 average viewers",
      icon: <Users className="h-6 w-6" />,
      color: "text-muted-foreground",
      bgGradient: "from-muted/20 to-muted/10",
      borderColor: "border-border",
      features: [
        "Basic leaderboard (up to 50 fans)",
        "5 polls per month",
        "Basic AI chat suggestions (10 per day)",
        "Community support",
        "Stream analytics dashboard"
      ],
      cta: "Get Started Free",
      ctaVariant: "outline" as const,
      popular: false
    },
    {
      name: "Pro",
      price: "$15",
      period: "per month",
      description: "Professional growth tools for growing streamers",
      target: "100-1000 average viewers",
      icon: <Zap className="h-6 w-6" />,
      color: "text-primary",
      bgGradient: "from-primary/20 to-accent/20",
      borderColor: "border-primary/30",
      features: [
        "Unlimited polls & leaderboards",
        "Advanced AI engagement (100 suggestions/day)",
        "Custom rewards system",
        "Basic analytics dashboard",
        "Email support",
        "Remove Crowdora branding"
      ],
      cta: "Upgrade to Pro",
      ctaVariant: "default" as const,
      popular: true
    },
    {
      name: "Creator",
      price: "$49",
      period: "per month",
      description: "Scale & customization for established streamers",
      target: "1000+ average viewers",
      icon: <Crown className="h-6 w-6" />,
      color: "text-accent",
      bgGradient: "from-accent/20 to-primary/20",
      borderColor: "border-accent/30",
      features: [
        "Everything in Pro",
        "Unlimited AI interactions",
        "Advanced analytics & insights",
        "Custom branding",
        "Integration APIs",
        "Priority support",
        "Dedicated account manager"
      ],
      cta: "Upgrade to Creator",
      ctaVariant: "default" as const,
      popular: false
    }
  ];

  const faqs = [
    {
      question: "Can I change my plan anytime?",
      answer: "Yes! You can upgrade or downgrade your plan at any time. Changes take effect immediately, and we'll prorate any billing differences."
    },
    {
      question: "What happens if I exceed my plan limits?",
      answer: "Don't worry! We'll notify you when you're approaching limits and offer easy upgrade options. Your stream won't be interrupted."
    },
    {
      question: "Do you offer refunds?",
      answer: "We offer a 14-day money-back guarantee for all paid plans. If you're not satisfied, we'll refund your payment, no questions asked."
    },
    {
      question: "Can I use Crowdora with any streaming platform?",
      answer: "Currently, we support Twitch with YouTube and other platforms coming soon. Our platform-agnostic design makes integration seamless."
    }
  ];

  return (
    <>
      <Helmet>
        <title>Pricing Plans – Crowdora Stream Engagement Platform</title>
        <meta name="description" content="Choose the perfect Crowdora plan for your stream. From free community features to advanced creator tools. 14-day money-back guarantee." />
        <link rel="canonical" href={typeof window !== 'undefined' ? `${window.location.origin}/pricing` : '/pricing'} />
      </Helmet>

      {/* Navigation */}
      <header role="banner" className="sticky top-0 z-50 w-full border-b bg-background/80 backdrop-blur-md">
        <nav className="mx-auto max-w-7xl flex items-center justify-between px-4 py-3" aria-label="Primary">
          <Link to="/" className="flex items-center gap-2 group">
            <div className="h-8 w-8 grid place-items-center rounded-lg bg-gradient-to-br from-primary to-accent text-primary-foreground border border-primary/20 group-hover:shadow-lg group-hover:shadow-primary/25 transition-all duration-300" aria-hidden="true">
              CR
            </div>
            <span className="font-bold text-xl tracking-tight">Crowdora</span>
          </Link>
          <div className="flex items-center gap-3">
            <Button asChild variant="ghost" size="sm"><Link to="/leaderboard">Leaderboard</Link></Button>
            <Button asChild variant="ghost" size="sm"><Link to="/polls">Polls</Link></Button>
            <Button asChild className="shadow-lg shadow-primary/25 hover:shadow-primary/40 transition-shadow">
              <Link to="/auth">Get Started Free</Link>
            </Button>
          </div>
        </nav>
      </header>

      <main className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5">
        {/* Hero Section */}
        <section className="py-20 md:py-32">
          <div className="mx-auto max-w-7xl px-4 text-center">
            <Badge className="mb-6 px-4 py-2 bg-primary/10 text-foreground border-primary/20">
              <Star className="h-4 w-4 mr-2" />
              Simple, transparent pricing
            </Badge>
            
            <h1 className="text-4xl md:text-6xl font-bold leading-tight mb-6 animate-fade-in">
              Choose your{" "}
              <span className="bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent">
                engagement level
              </span>
            </h1>
            
            <p className="text-xl md:text-2xl text-muted-foreground max-w-3xl mx-auto mb-12 animate-fade-in" style={{animationDelay: '0.2s'}}>
              Start free and scale as your community grows. All plans include our core engagement tools with no setup fees.
            </p>
          </div>
        </section>

        {/* Pricing Cards */}
        <section className="pb-20 md:pb-32">
          <div className="mx-auto max-w-7xl px-4">
            <div className="grid md:grid-cols-3 gap-8 lg:gap-12">
              {plans.map((plan, i) => (
                <Card key={plan.name} className={`relative overflow-hidden bg-gradient-to-br ${plan.bgGradient} ${plan.borderColor} border-2 hover:shadow-2xl hover:shadow-primary/20 transition-all duration-500 animate-fade-in ${plan.popular ? 'scale-105 ring-2 ring-primary/30' : 'hover:scale-105'}`} style={{animationDelay: `${i * 0.2}s`}}>
                  {plan.popular && (
                    <Badge className="absolute top-4 right-4 bg-primary text-primary-foreground border-primary">
                      <Sparkles className="h-3 w-3 mr-1" />
                      Most Popular
                    </Badge>
                  )}
                  
                  <CardHeader className="text-center pb-8">
                    <div className={`inline-flex p-4 rounded-full bg-gradient-to-br from-background to-muted mb-4 ${plan.color} mx-auto`}>
                      {plan.icon}
                    </div>
                    <CardTitle className="text-2xl font-bold mb-2">{plan.name}</CardTitle>
                    <div className="mb-4">
                      <span className="text-4xl md:text-5xl font-bold">{plan.price}</span>
                      {plan.price !== "Free" && <span className="text-muted-foreground ml-2">/{plan.period}</span>}
                    </div>
                    <p className="text-muted-foreground mb-2">{plan.description}</p>
                    <Badge variant="outline" className="text-xs">
                      {plan.target}
                    </Badge>
                  </CardHeader>
                  
                  <CardContent className="space-y-6">
                    <ul className="space-y-3">
                      {plan.features.map((feature, j) => (
                        <li key={j} className="flex items-start gap-3">
                          <Check className="h-5 w-5 text-success mt-0.5 flex-shrink-0" />
                          <span className="text-sm">{feature}</span>
                        </li>
                      ))}
                    </ul>
                    
                    <Button asChild size="lg" variant={plan.ctaVariant} className="w-full hover-scale">
                      <Link to="/auth" className="flex items-center justify-center gap-2">
                        {plan.cta}
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Feature Comparison */}
        <section className="py-20 bg-card/30">
          <div className="mx-auto max-w-7xl px-4">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold mb-4">
                Why streamers choose{" "}
                <span className="text-primary">Crowdora</span>
              </h2>
              <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
                Powerful features designed specifically for content creators
              </p>
            </div>
            
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                {
                  icon: <Bot className="h-6 w-6 text-primary" />,
                  title: "AI-Powered",
                  desc: "Smart suggestions that adapt to your audience"
                },
                {
                  icon: <MessageSquare className="h-6 w-6 text-accent" />,
                  title: "Real-time Polls",
                  desc: "Instant audience feedback and engagement"
                },
                {
                  icon: <BarChart3 className="h-6 w-6 text-success" />,
                  title: "Analytics",
                  desc: "Deep insights into viewer behavior"
                },
                {
                  icon: <Gift className="h-6 w-6 text-warning" />,
                  title: "Rewards",
                  desc: "Gamified loyalty system for your community"
                }
              ].map((feature, i) => (
                <div key={i} className="text-center p-6 rounded-xl bg-card border border-border/50 hover:border-primary/30 transition-all duration-300 animate-fade-in" style={{animationDelay: `${i * 0.1}s`}}>
                  <div className="inline-flex p-3 rounded-full bg-muted mb-4">
                    {feature.icon}
                  </div>
                  <h3 className="font-semibold mb-2">{feature.title}</h3>
                  <p className="text-sm text-muted-foreground">{feature.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ Section */}
        <section className="py-20">
          <div className="mx-auto max-w-4xl px-4">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold mb-4">
                Frequently asked questions
              </h2>
              <p className="text-xl text-muted-foreground">
                Everything you need to know about our pricing
              </p>
            </div>
            
            <div className="space-y-6">
              {faqs.map((faq, i) => (
                <Card key={i} className="p-6 hover:shadow-lg transition-shadow duration-300 animate-fade-in" style={{animationDelay: `${i * 0.1}s`}}>
                  <h3 className="font-semibold mb-3 text-lg">{faq.question}</h3>
                  <p className="text-muted-foreground leading-relaxed">{faq.answer}</p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-20 bg-gradient-to-br from-primary/10 via-background to-accent/10">
          <div className="mx-auto max-w-4xl px-4 text-center">
            <h2 className="text-3xl md:text-5xl font-bold mb-6">
              Ready to grow your{" "}
              <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                streaming community?
              </span>
            </h2>
            <p className="text-xl text-muted-foreground mb-10 max-w-2xl mx-auto">
              Join thousands of streamers using Crowdora to boost engagement and build stronger communities.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button asChild size="lg" className="text-lg px-10 py-6 shadow-2xl shadow-primary/40 hover:shadow-primary/60 transition-all duration-300">
                <Link to="/auth" className="flex items-center gap-2">
                  Start Free Today
                  <ArrowRight className="h-5 w-5" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="text-lg px-10 py-6 border-primary/30 hover:bg-primary/10">
                <Link to="/dashboard">View Demo</Link>
              </Button>
            </div>
            
            <p className="text-sm text-muted-foreground mt-8">
              No credit card required • 14-day money-back guarantee • Cancel anytime
            </p>
          </div>
        </section>
      </main>
    </>
  );
};

export default Pricing;