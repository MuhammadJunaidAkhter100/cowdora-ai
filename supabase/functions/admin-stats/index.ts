import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function count(admin: any, table: string) {
  const { count, error } = await admin.from(table).select("id", { count: "exact", head: true });
  if (error) throw new Error(`${table}: ${error.message}`);
  return count || 0;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const anon = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: req.headers.get("Authorization") || "" } },
    });
    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Auth user
    const { data: userRes, error: userErr } = await anon.auth.getUser();
    if (userErr || !userRes.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const user = userRes.user;

    // Check admin role via service role
    const { data: roleRow } = await admin.from("user_roles").select("id").eq("user_id", user.id).eq("role", "admin").maybeSingle();
    if (!roleRow) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const [profiles, streamers, streams, activeStreams, viewers, rewards, polls, events] = await Promise.all([
      count(admin, "profiles"),
      count(admin, "streamers"),
      count(admin, "streams"),
      (async () => {
        const { count, error } = await admin.from("streams").select("id", { count: "exact", head: true }).eq("is_live", true);
        if (error) throw new Error(`streams_active: ${error.message}`);
        return count || 0;
      })(),
      count(admin, "viewers"),
      count(admin, "rewards"),
      count(admin, "polls"),
      count(admin, "engagement_events"),
    ]);

    // recent streams
    const { data: recentStreams, error: recentErr } = await admin
      .from("streams")
      .select("id, title, started_at, is_live")
      .order("started_at", { ascending: false })
      .limit(5);
    if (recentErr) throw new Error(`recent_streams: ${recentErr.message}`);

    return new Response(
      JSON.stringify({
        ok: true,
        counts: { profiles, streamers, streams, activeStreams, viewers, rewards, polls, events },
        recentStreams,
        time: new Date().toISOString(),
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
