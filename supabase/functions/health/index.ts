import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import * as Sentry from "https://esm.sh/@sentry/deno@7.119.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const DSN = Deno.env.get("SENTRY_DSN") || "";
const hasValidDsn = /^https?:\/\//.test(DSN);
if (hasValidDsn) {
  Sentry.init({ dsn: DSN, environment: Deno.env.get("DENO_ENV") || "production" });
}
self.addEventListener("unhandledrejection", (e: any) => Sentry.captureException(e?.reason ?? e));
self.addEventListener("error", (e: any) => Sentry.captureException((e as any)?.error ?? new Error(String((e as any)?.message || "Edge error"))));

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

    const anon = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

    // DB connectivity check: HEAD-like select on public.profiles (publicly readable)
    const t0 = Date.now();
    const { error: dbErr } = await anon.from("profiles").select("user_id", { head: true, count: "exact" }).limit(1);
    const latency = Date.now() - t0;

    const url = new URL(SUPABASE_URL);
    const projectRef = url.hostname.split(".")[0];

    const payload = {
      ok: !dbErr,
      version: Deno.env.get("RELEASE") || Deno.env.get("DENO_DEPLOYMENT_ID") || "dev",
      env: {
        deno_env: Deno.env.get("DENO_ENV") || "production",
        project_ref: projectRef,
      },
      checks: {
        db: {
          reachable: !dbErr,
          latency_ms: latency,
          table: "profiles",
          error: dbErr ? String(dbErr.message || dbErr) : null,
        },
      },
      time: new Date().toISOString(),
    };

    return new Response(JSON.stringify(payload), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    try { Sentry.captureException(e); } catch {}
    return new Response(JSON.stringify({ ok: false, error: String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
