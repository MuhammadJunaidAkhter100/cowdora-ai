import React from "react";
import { Helmet } from "react-helmet-async";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Save, RefreshCw, Trash2, Edit3, ToggleLeft, ToggleRight } from "lucide-react";

interface Reward {
  id: string;
  title: string;
  description: string | null;
  cost_points: number;
  webhook_url: string | null;
  is_active: boolean;
  streamer_id: string;
  created_at: string;
  updated_at?: string;
}

const defaultForm = {
  id: undefined as string | undefined,
  title: "",
  description: "",
  cost_points: 100,
  webhook_url: "",
  is_active: true,
};

const RewardsPage: React.FC = () => {
  const { session, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const location = useLocation();

  const [streamerId, setStreamerId] = React.useState<string | null>(null);
  const [rewards, setRewards] = React.useState<Reward[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState(defaultForm);

  const userId = session?.user?.id;

  const loadStreamer = React.useCallback(async () => {
    if (!userId) return;
    const { data, error } = await supabase
      .from("streamers")
      .select("id")
      .maybeSingle();
    if (error) {
      console.error(error);
      toast({ title: "Error", description: "Failed to load streamer.", variant: "destructive" as any });
      return;
    }
    if (!data) {
      setStreamerId(null);
    } else {
      setStreamerId(data.id);
    }
  }, [userId, toast]);

  const loadRewards = React.useCallback(async () => {
    if (!streamerId) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("rewards")
      .select("id, title, description, cost_points, webhook_url, is_active, streamer_id, created_at, updated_at")
      .eq("streamer_id", streamerId)
      .order("created_at", { ascending: false });
    setLoading(false);
    if (error) {
      console.error(error);
      toast({ title: "Error", description: "Failed to load rewards.", variant: "destructive" as any });
      return;
    }
    setRewards((data || []) as Reward[]);
  }, [streamerId, toast]);

  React.useEffect(() => {
    if (!authLoading) {
      loadStreamer();
    }
}, [authLoading, loadStreamer]);

React.useEffect(() => {
  loadRewards();
}, [streamerId, loadRewards]);

React.useEffect(() => {
  const params = new URLSearchParams(location.search);
  const id = params.get('edit');
  if (id && rewards.length) {
    const r = rewards.find((x) => x.id === id);
    if (r) handleEdit(r);
  }
}, [location.search, rewards]);

const resetForm = () => setForm(defaultForm);

  const handleCreateStreamer = async () => {
    if (!userId) return;
    const { data, error } = await supabase
      .from("streamers")
      .insert([{ user_id: userId, settings: {}, channel_name: null }])
      .select("id")
      .single();
    if (error) {
      console.error(error);
      toast({ title: "Setup failed", description: error.message, variant: "destructive" as any });
      return;
    }
    setStreamerId(data.id);
    toast({ title: "Streamer ready", description: "You can now manage rewards." });
  };

  const handleEdit = (r: Reward) => {
    setForm({
      id: r.id,
      title: r.title,
      description: r.description ?? "",
      cost_points: r.cost_points,
      webhook_url: r.webhook_url ?? "",
      is_active: r.is_active,
    });
    // Smooth scroll to form
    document.getElementById("reward-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const confirmDelete = (id: string) => setConfirmDeleteId(id);

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    const { error } = await supabase.from("rewards").delete().eq("id", id).eq("streamer_id", streamerId);
    setDeletingId(null);
    setConfirmDeleteId(null);
    if (error) {
      console.error(error);
      toast({ title: "Delete failed", description: error.message, variant: "destructive" as any });
      return;
    }
    toast({ title: "Reward deleted" });
    setRewards((prev) => prev.filter((r) => r.id !== id));
    if (form.id === id) resetForm();
  };

  const handleToggleActive = async (r: Reward) => {
    const { data, error } = await supabase
      .from("rewards")
      .update({ is_active: !r.is_active })
      .eq("id", r.id)
      .eq("streamer_id", streamerId)
      .select("id, title, description, cost_points, webhook_url, is_active, streamer_id, created_at, updated_at")
      .maybeSingle();
    if (error) {
      console.error(error);
      toast({ title: "Update failed", description: error.message, variant: "destructive" as any });
      return;
    }
    if (!data) return;
    toast({ title: `Reward ${data.is_active ? "activated" : "paused"}` });
    setRewards((prev) => prev.map((x) => (x.id === r.id ? (data as Reward) : x)));
    if (form.id === r.id) setForm((f) => ({ ...f, is_active: (data as Reward).is_active }));
  };

  const isValidUrl = (url: string) => {
    try {
      const u = new URL(url);
      return u.protocol === "http:" || u.protocol === "https:";
    } catch {
      return false;
    }
  };

  const handleSubmit: React.FormEventHandler<HTMLFormElement> = async (e) => {
    e.preventDefault();
    if (!streamerId) return;

    const title = form.title.trim();
    if (!title) {
      toast({ title: "Title is required", variant: "destructive" as any });
      return;
    }

    const cost = Number(form.cost_points);
    if (!Number.isFinite(cost) || cost <= 0) {
      toast({ title: "Cost must be a positive number", variant: "destructive" as any });
      return;
    }

    const webhook = form.webhook_url?.trim();
    if (webhook && !isValidUrl(webhook)) {
      toast({ title: "Invalid webhook URL", description: "Use http(s) URLs only.", variant: "destructive" as any });
      return;
    }

    setSaving(true);
    const payload = {
      title,
      description: form.description?.trim() || null,
      cost_points: cost,
      webhook_url: webhook || null,
      is_active: !!form.is_active,
      streamer_id: streamerId,
    };

    let error; let data;
    if (form.id) {
      const res = await supabase
        .from("rewards")
        .update(payload)
        .eq("id", form.id)
        .eq("streamer_id", streamerId)
        .select("id, title, description, cost_points, webhook_url, is_active, streamer_id, created_at, updated_at")
        .maybeSingle();
      error = res.error; data = res.data;
    } else {
      const res = await supabase
        .from("rewards")
        .insert([payload])
        .select("id, title, description, cost_points, webhook_url, is_active, streamer_id, created_at, updated_at")
        .maybeSingle();
      error = res.error; data = res.data;
    }
    setSaving(false);

    if (error) {
      console.error(error);
      toast({ title: "Save failed", description: error.message, variant: "destructive" as any });
      return;
    }
    if (!data) return;

    if (form.id) {
      setRewards((prev) => prev.map((x) => (x.id === form.id ? (data as Reward) : x)));
      toast({ title: "Reward updated" });
    } else {
      setRewards((prev) => [data as Reward, ...prev]);
      toast({ title: "Reward created" });
    }
    resetForm();
  };

  const ldJson = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Crowdora Rewards Manager",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: typeof window !== "undefined" ? `${window.location.origin}/rewards` : "https://crowdora.app/rewards",
    description: "Manage channel rewards and viewer redemptions.",
  };

  return (
    <>
      <Helmet>
        <title>Rewards Manager | Crowdora</title>
        <meta name="description" content="Create, edit, and manage channel rewards and viewer redemptions." />
        <link
          rel="canonical"
          href={typeof window !== 'undefined' ? `${window.location.origin}/rewards` : '/rewards'}
        />
        <script type="application/ld+json">{JSON.stringify(ldJson)}</script>
      </Helmet>

      <main>
        <section className="animate-fade-in">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-2xl font-semibold">Rewards Manager</h1>
            {form.id && (
              <Button variant="secondary" onClick={resetForm} className="hover-scale">
                <Plus className="h-4 w-4" aria-hidden /> New reward
              </Button>
            )}
          </div>

          {!authLoading && !userId && (
            <Card className="mb-6 animate-fade-in">
              <CardHeader>
                <CardTitle>Sign in required</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">Please sign in to manage your rewards.</p>
              </CardContent>
            </Card>
          )}

          {!!userId && streamerId === null && (
            <Card className="mb-6 animate-fade-in">
              <CardHeader>
                <CardTitle>Complete quick setup</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-muted-foreground">
                  We couldn't find your streamer profile. Create it now to enable rewards.
                </p>
                <Button onClick={handleCreateStreamer} className="hover-scale">
                  <Plus className="h-4 w-4" aria-hidden /> Create Streamer Profile
                </Button>
              </CardContent>
            </Card>
          )}

          {!!streamerId && (
            <Card className="mb-6 animate-fade-in" id="reward-form">
              <CardHeader>
                <CardTitle>{form.id ? "Edit reward" : "Create a new reward"}</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="title">Title</Label>
                    <Input
                      id="title"
                      value={form.title}
                      onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                      placeholder="e.g. Highlight my message"
                      required
                      aria-required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="cost">Cost (points)</Label>
                    <Input
                      id="cost"
                      type="number"
                      inputMode="numeric"
                      step={1}
                      min={1}
                      value={form.cost_points}
                      onChange={(e) => setForm((f) => ({ ...f, cost_points: Number(e.target.value) }))}
                      placeholder="100"
                      required
                      aria-required
                    />
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="desc">Description</Label>
                    <Textarea
                      id="desc"
                      value={form.description}
                      onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                      placeholder="What happens when viewers redeem this"
                      rows={3}
                    />
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="webhook">Webhook URL (optional)</Label>
                    <Input
                      id="webhook"
                      type="url"
                      value={form.webhook_url}
                      onChange={(e) => setForm((f) => ({ ...f, webhook_url: e.target.value }))}
                      placeholder="https://example.com/redeem"
                    />
                    <p className="text-xs text-muted-foreground">We'll call this URL when a viewer redeems the reward.</p>
                  </div>

                  <div className="flex items-center gap-2 md:col-span-2">
                    <Switch
                      id="active"
                      checked={form.is_active}
                      onCheckedChange={(v) => setForm((f) => ({ ...f, is_active: v }))}
                      aria-label="Toggle active"
                    />
                    <Label htmlFor="active">Active</Label>
                  </div>

                  <div className="flex gap-2 md:col-span-2">
                    <Button type="submit" disabled={saving} className="hover-scale">
                      {saving ? (
                        <>
                          <RefreshCw className="h-4 w-4 animate-spin" aria-hidden /> Saving…
                        </>
                      ) : (
                        <>
                          <Save className="h-4 w-4" aria-hidden /> {form.id ? "Update" : "Create"}
                        </>
                      )}
                    </Button>
                    {form.id && (
                      <Button type="button" variant="secondary" onClick={resetForm} className="hover-scale">
                        Cancel
                      </Button>
                    )}
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {!!streamerId && (
            <Card className="animate-fade-in">
              <CardHeader>
                <CardTitle>Existing rewards</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Title</TableHead>
                        <TableHead>Cost</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="w-[260px]">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {loading ? (
                        Array.from({ length: 3 }).map((_, i) => (
                          <TableRow key={`s-${i}`} className="animate-fade-in">
                            <TableCell>
                              <div className="space-y-2">
                                <Skeleton className="h-4 w-40" />
                                <Skeleton className="h-3 w-64" />
                              </div>
                            </TableCell>
                            <TableCell>
                              <Skeleton className="h-4 w-12" />
                            </TableCell>
                            <TableCell>
                              <Skeleton className="h-6 w-16" />
                            </TableCell>
                            <TableCell>
                              <div className="flex gap-2">
                                <Skeleton className="h-9 w-20" />
                                <Skeleton className="h-9 w-24" />
                                <Skeleton className="h-9 w-20" />
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      ) : rewards.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4}>
                            <div className="text-muted-foreground">No rewards yet. Create your first reward above.</div>
                          </TableCell>
                        </TableRow>
                      ) : (
                        rewards.map((r) => (
                          <TableRow key={r.id} className="animate-fade-in">
                            <TableCell>
                              <div className="font-medium">{r.title}</div>
                              {r.description && (
                                <div className="text-sm text-muted-foreground line-clamp-2">{r.description}</div>
                              )}
                            </TableCell>
                            <TableCell>{r.cost_points.toLocaleString()}</TableCell>
                            <TableCell>
                              {r.is_active ? (
                                <Badge>Active</Badge>
                              ) : (
                                <Badge variant="secondary">Paused</Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-2">
                                <Button variant="secondary" size="sm" onClick={() => handleEdit(r)} className="hover-scale">
                                  <Edit3 className="h-4 w-4" aria-hidden /> Edit
                                </Button>
                                <Button variant="outline" size="sm" onClick={() => handleToggleActive(r)} className="hover-scale">
                                  {r.is_active ? (
                                    <>
                                      <ToggleLeft className="h-4 w-4" aria-hidden /> Pause
                                    </>
                                  ) : (
                                    <>
                                      <ToggleRight className="h-4 w-4" aria-hidden /> Activate
                                    </>
                                  )}
                                </Button>
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  onClick={() => confirmDelete(r.id)}
                                  disabled={deletingId === r.id}
                                  className="hover-scale"
                                >
                                  {deletingId === r.id ? (
                                    <>
                                      <RefreshCw className="h-4 w-4 animate-spin" aria-hidden /> Deleting…
                                    </>
                                  ) : (
                                    <>
                                      <Trash2 className="h-4 w-4" aria-hidden /> Delete
                                    </>
                                  )}
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}
        </section>
      </main>

      <AlertDialog open={!!confirmDeleteId} onOpenChange={(open) => !open && setConfirmDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete reward?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the reward and remove it from your channel.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => confirmDeleteId && handleDelete(confirmDeleteId)}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default RewardsPage;
