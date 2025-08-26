import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Landing from "./pages/Landing";
import Pricing from "./pages/Pricing";
import NotFound from "./pages/NotFound";
import Auth from "./pages/Auth";
import { StreamerDashboard } from "@/components/dashboard/StreamerDashboard";
import AppLayout from "@/components/layout/AppLayout";
import PollsPage from "@/pages/Polls";
import RewardsPage from "@/pages/Rewards";
import LeaderboardPage from "@/pages/LeaderboardPage";
import AIPage from "@/pages/AI";
import SettingsPage from "@/pages/Settings";
import SimulateViewerPage from "@/pages/SimulateViewer";
import RedemptionsPage from "@/pages/Redemptions";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { HelmetProvider } from "react-helmet-async";
import ExtPanel from "@/pages/ext/ExtPanel";
import SentimentOverlay from "@/pages/ext/SentimentOverlay";
import QAPage from "@/pages/QA";
import PrivacyPolicy from "@/pages/PrivacyPolicy";
import AdminDashboard from "@/pages/admin/AdminDashboard";
import * as Sentry from "@sentry/react";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60 * 1000,
      retry: 2,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 1,
    },
  },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <AuthProvider>
        <HelmetProvider>
          
          <Sentry.ErrorBoundary fallback={<div role="alert" className="p-4 text-destructive">An unexpected error occurred. Please reload.</div>}>
            <BrowserRouter>
              <Routes>
                <Route path="/" element={<Landing />} />
                <Route path="/pricing" element={<Pricing />} />
                <Route path="/auth" element={<Auth />} />

                {/* Public Twitch Extension surfaces */}
                <Route path="/ext/panel" element={<ExtPanel />} />
                <Route path="/ext/overlay" element={<SentimentOverlay />} />
                <Route path="/qa" element={<QAPage />} />
                <Route path="/privacy" element={<PrivacyPolicy />} />

                <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
                  <Route path="/dashboard" element={<StreamerDashboard />} />
                  <Route path="/polls" element={<PollsPage />} />
                  <Route path="/rewards" element={<RewardsPage />} />
                  <Route path="/redemptions" element={<RedemptionsPage />} />
                  <Route path="/leaderboard" element={<LeaderboardPage />} />
                  <Route path="/ai" element={<AIPage />} />
                  <Route path="/admin" element={<AdminDashboard />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/simulate-viewer" element={<SimulateViewerPage />} />
                </Route>

                {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                <Route path="*" element={<NotFound />} />
              </Routes>
            </BrowserRouter>
          </Sentry.ErrorBoundary>
        </HelmetProvider>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
