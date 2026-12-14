import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

/**
 * Lightweight health check. Requires a bearer token matching HEALTH_CHECK_SECRET
 * (or the service-role key) to prevent reconnaissance. Returns 200 + JSON when
 * all systems are reachable, 503 with sanitised details otherwise. No secret
 * names or raw error messages are leaked.
 */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  // --- Auth: require a shared secret bearer token ---------------------------
  const expected = Deno.env.get("HEALTH_CHECK_SECRET") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const provided = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!expected || !provided || provided !== expected) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const checks: Record<string, { ok: boolean; latency_ms?: number }> = {};
  const start = Date.now();

  // 1. Database round-trip via a trivial select
  try {
    const t0 = performance.now();
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const { error } = await supabase
      .from("claim_statuses")
      .select("slug", { count: "exact", head: true })
      .limit(1);
    if (error) console.error("health-check db error", error);
    checks.database = {
      ok: !error,
      latency_ms: Math.round(performance.now() - t0),
    };
  } catch (e) {
    console.error("health-check db exception", e);
    checks.database = { ok: false };
  }

  // 2. Required secrets present (boolean only — never enumerate names publicly)
  const requiredSecrets = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"];
  const missing = requiredSecrets.filter((k) => !Deno.env.get(k));
  if (missing.length) console.error("health-check missing secrets", missing);
  checks.secrets = { ok: missing.length === 0 };

  const ok = Object.values(checks).every((c) => c.ok);
  return new Response(
    JSON.stringify({ ok, timestamp: new Date().toISOString(), total_ms: Date.now() - start, checks }),
    {
      status: ok ? 200 : 503,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    },
  );
});
