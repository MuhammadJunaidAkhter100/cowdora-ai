// src/pages/Auth.tsx
import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GamingButton } from "@/components/ui/gaming-button";
import { useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";

import { login, register } from "@/api/auth";
import { getSession } from "@/lib/token";

const Auth: React.FC = () => {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Only used for signup
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  // Redirect if already logged in
  useEffect(() => {
    const { access, user } = getSession();
    if (access && user) {
      navigate("/dashboard", { replace: true });
    }
  }, [navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (mode === "signin") {
        const { error } = await login(email.trim(), password);
        if (error) setError(error);
        else navigate("/dashboard", { replace: true });
      } else {
        // signup
        if (!firstName.trim() || !lastName.trim()) {
          setError("Please provide your first and last name.");
        } else {
          const { error } = await register(
            email.trim(),
            password,
            firstName.trim(),
            lastName.trim()
          );
          if (error) {
            setError(error);
          } else {
            // If your API does not auto-login on signup,
            // redirect to sign in mode instead:
            setMode("signin");
          }
        }
      }
    } catch (err) {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Helmet>
        <title>{mode === "signin" ? "Sign in to Crowdora" : "Create your Crowdora account"}</title>
        <meta
          name="description"
          content={
            mode === "signin"
              ? "Securely sign in to Crowdora to access your AI-powered streaming dashboard."
              : "Create your account to start using Crowdora."
          }
        />
        <link
          rel="canonical"
          href={typeof window !== "undefined" ? `${window.location.origin}/auth` : "/auth"}
        />
        <meta name="robots" content="noindex,follow" />
      </Helmet>

      <main className="min-h-screen bg-background flex items-center justify-center p-6">
        <Card className="w-full max-w-md card-gaming">
          <CardHeader className="space-y-1">
            <CardTitle className="text-2xl font-bold gradient-gaming bg-clip-text text-transparent">
              {mode === "signin" ? "Welcome back" : "Create your account"}
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              {mode === "signin" ? "Sign in to access your dashboard" : "Sign up to start using StreamPulse"}
            </p>
          </CardHeader>

{/* heeyyy    */}
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "signup" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="first_name">First name</Label>
                    <Input
                      id="first_name"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      required
                      placeholder="Jane"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="last_name">Last name</Label>
                    <Input
                      id="last_name"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      required
                      placeholder="Doe"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="you@example.com"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  minLength={6}
                />
              </div>

              {error && <div className="text-sm text-destructive">{error}</div>}

              <GamingButton type="submit" variant="gaming" className="w-full" disabled={loading}>
                {loading ? "Please wait…" : mode === "signin" ? "Sign In" : "Create Account"}
              </GamingButton>

              <div className="text-center text-sm text-muted-foreground">
                {mode === "signin" ? (
                  <button
                    type="button"
                    onClick={() => setMode("signup")}
                    className="underline decoration-dotted"
                  >
                    Need an account? Sign up
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setMode("signin")}
                    className="underline decoration-dotted"
                  >
                    Already have an account? Sign in
                  </button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      </main>
    </>
  );
};

export default Auth;
