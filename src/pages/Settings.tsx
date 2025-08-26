import React from "react";
import { Helmet } from "react-helmet-async";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import TwitchExtensionCard from "@/components/twitch/TwitchExtensionCard";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import * as Sentry from "@sentry/react";
import { supabase } from "@/integrations/supabase/client";
import { Textarea } from "@/components/ui/textarea";
import { Settings as SettingsIcon, Puzzle, Bug, Download, Trash2, ClipboardCopy, LogOut } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
const SettingsPage: React.FC = () => {
  const { toast } = useToast();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [dsn, setDsn] = React.useState<string>(() => {
    try {
      return typeof window !== 'undefined' ? localStorage.getItem('sentry_dsn') || '' : '';
    } catch {
      return '';
    }
  });
  const saveDSN = React.useCallback(() => {
    try {
      if (dsn) {
        localStorage.setItem('sentry_dsn', dsn);
        (globalThis as any).__SENTRY_DSN = dsn;
        toast({ title: 'Saved', description: 'Sentry DSN saved. Reload to apply.' });
      } else {
        localStorage.removeItem('sentry_dsn');
        (globalThis as any).__SENTRY_DSN = undefined;
        toast({ title: 'Removed', description: 'Sentry DSN cleared.' });
      }
    } catch (e) {
      toast({ title: 'Error', description: 'Failed to save DSN.' });
    }
  }, [dsn, toast]);

  const [busyExport, setBusyExport] = React.useState(false);
  const [busyDelete, setBusyDelete] = React.useState(false);
  const [exportJson, setExportJson] = React.useState<string | null>(null);
  const [busyTest, setBusyTest] = React.useState(false);

  const handleExportData = async () => {
    try {
      setBusyExport(true);
      const { data, error } = await supabase.functions.invoke('user-data-export');
      if (error) throw error;
      const json = data ?? {};
      setExportJson(JSON.stringify(json, null, 2));
      const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `crowdora-export-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast({ title: 'Export ready', description: 'Your data was downloaded as JSON.' });
    } catch (e: any) {
      toast({ title: 'Export failed', description: e?.message || 'Please try again.' });
    } finally {
      setBusyExport(false);
    }
  };

  const handleDeleteData = async () => {
    const ok = window.confirm('This will delete your personal data stored by Crowdora. Continue?');
    if (!ok) return;
    try {
      setBusyDelete(true);
      const { data, error } = await supabase.functions.invoke('user-data-delete', { body: { confirm: true } });
      if (error || (data && Array.isArray((data as any).errors) && (data as any).errors.length)) {
        throw new Error(error?.message || ((data as any).errors || []).join(', ') || 'Delete failed');
      }
      toast({ title: 'Deletion complete', description: 'Your personal data has been deleted.' });
    } catch (e: any) {
      toast({ title: 'Delete failed', description: e?.message || 'Please try again.' });
    } finally {
      setBusyDelete(false);
    }
  };

  const handleCopyExport = async () => {
    if (!exportJson) return;
    try {
      await navigator.clipboard.writeText(exportJson);
      toast({ title: 'Copied', description: 'Export JSON copied to clipboard.' });
    } catch {
      toast({ title: 'Copy failed', description: 'Clipboard permissions denied.' });
    }
  };

  const handleDownloadExport = () => {
    if (!exportJson) return;
    const blob = new Blob([exportJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `crowdora-export-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleClearPreview = () => setExportJson(null);

  const handleSentryTest = async () => {
    try {
      setBusyTest(true);
      const id1 = Sentry.captureMessage('Crowdora Sentry frontend test');
      const id2 = Sentry.captureException(new Error('Crowdora Sentry test error (captured)'));
      const ids = [id1, id2].filter(Boolean).join(', ');
      toast({ title: 'Sentry test sent', description: ids ? `Event IDs: ${ids}` : 'Events queued.' });
    } catch (e: any) {
      toast({ title: 'Sentry test failed', description: e?.message || 'Please try again.' });
    } finally {
      setBusyTest(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      toast({ title: 'Signed out', description: 'You have been logged out.' });
      navigate('/auth', { replace: true });
    } catch (e: any) {
      toast({ title: 'Sign out failed', description: e?.message || 'Please try again.' });
    }
  };

  return (
    <>
      <Helmet>
        <title>Settings | Crowdora</title>
        <meta name="description" content="Manage account and channel settings for Crowdora." />
        <link rel="canonical" href={typeof window !== 'undefined' ? `${window.location.origin}/settings` : '/settings'} />
      </Helmet>
      <section>
        <h1 className="text-2xl font-semibold mb-4">Settings</h1>
        <Card>
          <CardHeader>
            <CardTitle>
              <span className="inline-flex items-center gap-2"><SettingsIcon className="h-5 w-5" aria-hidden /> Account & Channel</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <p className="text-muted-foreground">Basic settings.</p>
              <Button variant="secondary" onClick={handleSignOut} aria-label="Sign out of Crowdora">
                <span className="inline-flex items-center gap-2"><LogOut className="h-4 w-4" aria-hidden /> Sign out</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Twitch Extension configuration */}
        <div className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>
                <span className="inline-flex items-center gap-2"><Puzzle className="h-5 w-5" aria-hidden /> Twitch Extension</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <TwitchExtensionCard />
            </CardContent>
          </Card>
        </div>

        {/* Error Monitoring (Sentry) */}
        <div className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>
                <span className="inline-flex items-center gap-2"><Bug className="h-5 w-5" aria-hidden /> Error Monitoring (Sentry)</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-muted-foreground">Set your Sentry DSN for frontend error reporting. Stored locally in your browser.</p>
              <div className="flex gap-2 items-center">
                <Input
                  aria-label="Sentry DSN"
                  placeholder="https://xxxxxxxxxxxx.ingest.sentry.io/1234567"
                  value={dsn}
                  onChange={(e) => setDsn(e.target.value)}
                />
                <Button onClick={saveDSN}>Save</Button>
                <Button
                  variant="secondary"
                  onClick={handleSentryTest}
                  disabled={busyTest}
                >
                  {busyTest ? 'Sending…' : (
                    <span className="inline-flex items-center gap-2"><Bug className="h-4 w-4" aria-hidden /> Send Test</span>
                  )}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">Reload after saving to initialize Sentry with the new DSN.</p>
              <p className="text-xs text-muted-foreground">Status: {(globalThis as any).__SENTRY_ACTIVE ? 'Active' : 'Disabled'}</p>
            </CardContent>
          </Card>
        </div>

        {/* Privacy & Data */}
        <div className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Privacy & Data</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-muted-foreground">Export or delete the personal data associated with your account.</p>
              <div className="flex flex-wrap gap-2 items-center">
                <Button onClick={handleExportData} disabled={busyExport}>
                  {busyExport ? 'Preparing…' : (
                    <span className="inline-flex items-center gap-2"><Download className="h-4 w-4" aria-hidden /> Export my data (JSON)</span>
                  )}
                </Button>
                <Button variant="destructive" onClick={handleDeleteData} disabled={busyDelete}>
                  {busyDelete ? 'Deleting…' : (
                    <span className="inline-flex items-center gap-2"><Trash2 className="h-4 w-4" aria-hidden /> Delete my data</span>
                  )}
                </Button>
              </div>
              {exportJson && (
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">Latest export preview (JSON)</p>
                  <Textarea value={exportJson} readOnly rows={8} />
                  <div className="flex gap-2">
                    <Button variant="secondary" onClick={handleCopyExport}>
                      <span className="inline-flex items-center gap-2"><ClipboardCopy className="h-4 w-4" aria-hidden /> Copy</span>
                    </Button>
                    <Button onClick={handleDownloadExport}>
                      <span className="inline-flex items-center gap-2"><Download className="h-4 w-4" aria-hidden /> Download</span>
                    </Button>
                    <Button variant="ghost" onClick={handleClearPreview}>Clear</Button>
                  </div>
                </div>
              )}
              <p className="text-xs text-muted-foreground">Export first if you want a copy. Deletion removes your rows (achievements, votes, redemptions, events, identities, viewer/profile).</p>
            </CardContent>
          </Card>
        </div>
      </section>
    </>
  );
};

export default SettingsPage;
