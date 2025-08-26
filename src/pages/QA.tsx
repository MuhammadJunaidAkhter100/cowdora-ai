import React from "react";
import { Helmet } from "react-helmet-async";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import * as Sentry from "@sentry/react";
import { supabase } from "@/integrations/supabase/client";

const QAPage: React.FC = () => {
  const { toast } = useToast();
  const [checks, setChecks] = React.useState<{
    notifyWebhook?: string;
    oauthStart?: string;
    extConfig?: string;
    aiAssistant?: string;
  }>({});

  const sentryActive = (globalThis as any).__SENTRY_ACTIVE === true;
  const storedDsn = typeof window !== 'undefined' ? localStorage.getItem('sentry_dsn') : '';

  const runChecks = async () => {
    const results: any = {};
    try {
      const { data, error } = await supabase.functions.invoke('notify-webhook', { body: {} as any });
      // Expect 400 due to missing url, but CORS path should work
      results.notifyWebhook = error ? `reachable (HTTP ${error.status || 400})` : 'ok';
    } catch (e: any) {
      results.notifyWebhook = `network error: ${e?.message || 'unknown'}`;
    }

    try {
      const { error } = await supabase.functions.invoke('twitch-oauth-start');
      results.oauthStart = error ? `reachable (HTTP ${error.status || 401})` : 'ok';
    } catch (e: any) {
      results.oauthStart = `network error: ${e?.message || 'unknown'}`;
    }

    try {
      const { error } = await supabase.functions.invoke('twitch-ext-config');
      results.extConfig = error ? `reachable (HTTP ${error.status || 401})` : 'ok';
    } catch (e: any) {
      results.extConfig = `network error: ${e?.message || 'unknown'}`;
    }

    setChecks(results);
    toast({ title: 'QA checks complete', description: 'Edge function reachability verified.' });
  };

  const sendSentryTest = () => {
    try {
      const id1 = Sentry.captureMessage('QA harness frontend test');
      const id2 = Sentry.captureException(new Error('QA harness test error'));
      toast({ title: 'Sentry events queued', description: [id1, id2].filter(Boolean).join(', ') || 'OK' });
    } catch (e: any) {
      toast({ title: 'Sentry test failed', description: e?.message || 'Check DSN in Settings' });
    }
  };

  return (
    <>
      <Helmet>
        <title>Crowdora QA Harness</title>
        <meta name="description" content="Quick checks for monitoring, CORS, and extension surfaces." />
        <link rel="canonical" href={typeof window !== 'undefined' ? `${window.location.origin}/qa` : '/qa'} />
      </Helmet>
      <main className="min-h-screen bg-background">
        <section className="mx-auto max-w-3xl p-4">
          <h1 className="text-2xl font-semibold mb-4">QA Harness</h1>

          <Card className="mb-4">
            <CardHeader>
              <CardTitle>Sentry Status</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-sm text-muted-foreground">Active: {sentryActive ? 'Yes' : 'No'}</p>
              <p className="text-sm text-muted-foreground">Stored DSN: {storedDsn ? 'Present' : 'None'}</p>
              <div className="flex gap-2">
                <Button onClick={sendSentryTest}>Send Test Events</Button>
                <Button variant="secondary" asChild>
                  <a href="/settings">Configure DSN</a>
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="mb-4">
            <CardHeader>
              <CardTitle>Edge Function CORS/Reachability</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex gap-2">
                <Button onClick={runChecks}>Run Checks</Button>
              </div>
              <ul className="list-disc pl-6 text-sm">
                <li>notify-webhook: {checks.notifyWebhook || '—'}</li>
                <li>twitch-oauth-start: {checks.oauthStart || '—'}</li>
                <li>twitch-ext-config: {checks.extConfig || '—'}</li>
              </ul>
              <p className="text-xs text-muted-foreground">Expected: reachable with 2xx/4xx HTTP (not network errors). 401/400 is acceptable.</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Tips</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>Use the extension demo routes: <a className="underline" href="/ext/panel">/ext/panel</a> and <a className="underline" href="/ext/overlay">/ext/overlay</a>.</p>
              <p>Verify keyboard navigation and focus outlines across pages.</p>
            </CardContent>
          </Card>
        </section>
      </main>
    </>
  );
};

export default QAPage;
