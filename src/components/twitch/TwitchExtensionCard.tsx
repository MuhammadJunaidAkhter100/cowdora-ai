
import React, { useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Puzzle, Settings2 } from "lucide-react";

type ExtConfig = {
  showLeaderboard: boolean;
  showSentiment: boolean;
  theme: "light" | "dark";
};

const defaults: ExtConfig = { showLeaderboard: true, showSentiment: true, theme: "dark" };

const TwitchExtensionCard: React.FC = () => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [cfg, setCfg] = useState<ExtConfig>(defaults);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    supabase.functions.invoke("twitch-ext-config", { method: "GET" })
      .then(({ data, error }) => {
        if (error) throw error;
        if (data?.extension && mounted) setCfg({
          showLeaderboard: Boolean(data.extension.showLeaderboard),
          showSentiment: Boolean(data.extension.showSentiment),
          theme: (data.extension.theme === "light" ? "light" : "dark"),
        });
      })
      .catch((e) => {
        console.warn("Load ext cfg failed", e);
        toast({ title: "Extension config", description: "Using defaults.", variant: "default" });
      })
      .finally(() => setLoading(false));
    return () => { mounted = false; };
  }, []);

  const onSave = async () => {
    setLoading(true);
    const { data, error } = await supabase.functions.invoke("twitch-ext-config", {
      method: "POST",
      body: { extension: cfg },
    });
    setLoading(false);
    if (error) {
      toast({ title: "Save failed", description: error.message || String(error), variant: "destructive" });
    } else {
      toast({ title: "Saved", description: "Twitch Extension settings updated." });
    }
  };

  return (
    <Card className="card-gaming overflow-hidden border-2 border-accent/20 bg-gradient-to-br from-background via-background to-accent/5">
      <CardHeader className="relative">
        <div className="absolute inset-0 -z-10 pointer-events-none bg-gradient-to-r from-accent/10 via-primary/5 to-transparent opacity-50" aria-hidden="true"></div>
        <CardTitle className="relative z-20 flex items-center gap-3 text-lg font-bold">
          <div className="p-2 rounded-full bg-gradient-to-br from-accent/20 to-primary/20">
            <Puzzle className="w-5 h-5 text-accent" />
          </div>
          Twitch Extension
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Configure what your audience sees in the Twitch Extension panel. You can install the extension in your Twitch dashboard and these settings will apply instantly.
        </p>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Settings2 className="w-4 h-4 text-primary" />
            <Label htmlFor="showLeaderboard" className="text-sm">Show Leaderboard</Label>
          </div>
          <Switch
            id="showLeaderboard"
            checked={cfg.showLeaderboard}
            onCheckedChange={(v) => setCfg((c) => ({ ...c, showLeaderboard: v }))}
          />
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Settings2 className="w-4 h-4 text-primary" />
            <Label htmlFor="showSentiment" className="text-sm">Show Sentiment</Label>
          </div>
          <Switch
            id="showSentiment"
            checked={cfg.showSentiment}
            onCheckedChange={(v) => setCfg((c) => ({ ...c, showSentiment: v }))}
          />
        </div>

        <div className="space-y-2">
          <Label id="theme-label" className="text-sm">Theme</Label>
          <Select
            value={cfg.theme}
            onValueChange={(v: "light" | "dark") => setCfg((c) => ({ ...c, theme: v }))}
          >
            <SelectTrigger className="w-40" aria-labelledby="theme-label">
              <SelectValue placeholder="Theme" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="dark">Dark</SelectItem>
              <SelectItem value="light">Light</SelectItem>
            </SelectContent>
          </Select>

          {/* Live theme preview - reflects the selected theme and toggles */}
          <div className="pt-2 space-y-2">
            <Label className="text-xs text-muted-foreground">Live preview</Label>
            <div className={cfg.theme === "dark" ? "dark" : ""}>
              <div className="rounded-lg border bg-background text-foreground overflow-hidden">
                <div className="px-3 py-2 bg-muted text-muted-foreground text-xs font-medium">Crowdora Extension</div>
                <div className="p-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                  {cfg.showLeaderboard && (
                    <div className="rounded-md border p-3">
                      <div className="text-xs text-muted-foreground mb-2">Leaderboard</div>
                      <div className="space-y-1 text-sm">
                        <div className="flex justify-between"><span>ViewerOne</span><span>1200</span></div>
                        <div className="flex justify-between"><span>ViewerTwo</span><span>980</span></div>
                        <div className="flex justify-between"><span>ViewerThree</span><span>860</span></div>
                      </div>
                    </div>
                  )}
                  {cfg.showSentiment && (
                    <div className="rounded-md border p-3">
                      <div className="text-xs text-muted-foreground mb-2">Sentiment</div>
                      <div className="h-20 rounded bg-accent/20 border border-accent/30" aria-hidden="true" />
                      <div className="mt-2 text-xs text-muted-foreground">Last 10m: Positive ↑</div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <Button onClick={onSave} disabled={loading} variant="secondary">
            {loading ? "Saving…" : "Save Settings"}
          </Button>
        </div>

        <div className="text-xs text-muted-foreground">
          Note: For panel auth, the extension uses a signed JWT from Twitch (handled by our edge functions). No additional setup is required after installation.
        </div>
      </CardContent>
    </Card>
  );
};

export default TwitchExtensionCard;
