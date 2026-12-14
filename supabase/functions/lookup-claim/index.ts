import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const NOT_FOUND_MSG =
  "Geen claim gevonden met dit factuurnummer of kenteken. Controleer uw gegevens en probeer het opnieuw.";

const RATE_LIMITED_MSG =
  "Te veel pogingen. Probeer het over 15 minuten opnieuw.";

// Rate-limiting thresholds
const MAX_FAILED_ATTEMPTS = 8; // per window
const WINDOW_MINUTES = 15;

function normalizePlate(v: string): string {
  return (v ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function normalizeInvoice(v: string): string {
  return (v ?? "").trim().toUpperCase();
}

function getIp(req: Request): string {
  return (
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-real-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );

  const ip = getIp(req);

  try {
    // ---- Rate limiting: count failed attempts in window ----
    const sinceIso = new Date(Date.now() - WINDOW_MINUTES * 60_000).toISOString();
    const { count: failedCount } = await supabase
      .from("lookup_attempts")
      .select("id", { count: "exact", head: true })
      .eq("ip_address", ip)
      .eq("source", "lookup")
      .eq("success", false)
      .gte("attempted_at", sinceIso);

    if ((failedCount ?? 0) >= MAX_FAILED_ATTEMPTS) {
      return new Response(
        JSON.stringify({ error: RATE_LIMITED_MSG }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const body = await req.json().catch(() => ({}));
    const invoiceRaw = (body?.invoice_number ?? body?.query ?? "").toString().trim();
    const plateRaw = (body?.license_plate ?? "").toString().trim();

    if (!invoiceRaw || !plateRaw) {
      return new Response(
        JSON.stringify({ error: "Vul zowel factuurnummer als kenteken in." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const invoice = normalizeInvoice(invoiceRaw);
    const plateNorm = normalizePlate(plateRaw);

    const { data: byInvoice, error: invErr } = await supabase
      .from("claims")
      .select(
        "id, invoice_number, first_name, last_name, brand, model, license_plate, status, assigned_to, customer_response_requested_at, customer_response_submitted_at",
      )
      .is("deleted_at", null)
      .ilike("invoice_number", invoice)
      .limit(20);

    if (invErr) console.error("lookup-claim invoice error", invErr);

    const matchRaw = (byInvoice ?? []).find(
      (c) => normalizePlate(c.license_plate) === plateNorm,
    ) ?? null;

    if (!matchRaw) {
      // Log failed attempt
      await supabase.from("lookup_attempts").insert({ ip_address: ip, success: false, source: "lookup" });
      return new Response(
        JSON.stringify({ error: NOT_FOUND_MSG }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const responseRequested =
      !!matchRaw.customer_response_requested_at && !matchRaw.customer_response_submitted_at;

    // Strip interne velden + assigned_to email uit publieke response
    const {
      customer_response_requested_at,
      customer_response_submitted_at,
      assigned_to: assignedEmail,
      ...rest
    } = matchRaw as any;

    // Resolve assigned employee email → display name only
    let assignedDisplay: string | null = null;
    if (assignedEmail && typeof assignedEmail === "string") {
      if (assignedEmail.includes("@")) {
        const { data: emp } = await supabase
          .from("employees")
          .select("name")
          .eq("email", assignedEmail.toLowerCase())
          .maybeSingle();
        assignedDisplay = emp?.name ?? assignedEmail.split("@")[0];
      } else {
        assignedDisplay = assignedEmail;
      }
    }
    const match = { ...rest, assigned_to: assignedDisplay };

    const { data: updates, error: upErr } = await supabase
      .from("claim_updates")
      .select("id, update_text, created_at, is_final, is_internal, created_by")
      .eq("claim_id", match.id)
      .eq("is_internal", false)
      .order("created_at", { ascending: true });

    if (upErr) console.error("lookup-claim updates error", upErr);

    const rawUpdates = updates ?? [];
    const emailSet = new Set<string>();
    for (const u of rawUpdates) {
      const cb = (u as any).created_by;
      if (typeof cb === "string" && cb.includes("@")) emailSet.add(cb.toLowerCase());
    }

    const emailToName = new Map<string, string>();
    if (emailSet.size > 0) {
      const { data: emps } = await supabase
        .from("employees")
        .select("name, email")
        .in("email", Array.from(emailSet));
      if (emps) {
        for (const e of emps as Array<{ name: string; email: string }>) {
          if (e.email && e.name) emailToName.set(e.email.toLowerCase(), e.name);
        }
      }
    }

    const mappedUpdates = rawUpdates.map((u: any) => {
      const cb: string | null = u.created_by ?? null;
      let display: string | null = cb;
      if (cb) {
        if (cb === "Klant") {
          display = "U";
        } else if (cb.includes("@")) {
          display = emailToName.get(cb.toLowerCase()) ?? cb.split("@")[0];
        }
      }
      return { ...u, created_by: display };
    });

    const { data: appts } = await supabase
      .from("chat_appointments")
      .select("id, appointment_date, appointment_time, appointment_at, status, ended_at, is_invited")
      .eq("claim_id", match.id)
      .neq("status", "cancelled")
      .neq("status", "completed")
      .is("ended_at", null)
      .order("appointment_at", { ascending: true });

    // Successful lookups are NOT logged to lookup_attempts: the rate limit only
    // counts failed attempts, so success rows are pure ballast that would only
    // grow the table forever. We do trigger the periodic cleanup of old failed
    // rows (best-effort).
    supabase.rpc("cleanup_old_lookup_attempts").then(() => {}).catch(() => {});

    return new Response(
      JSON.stringify({
        claim: match,
        updates: mappedUpdates,
        response_requested: responseRequested,
        appointments: appts ?? [],
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("lookup-claim unexpected error", err);
    await supabase.from("lookup_attempts").insert({ ip_address: ip, success: false, source: "lookup" }).then(() => {}).catch(() => {});
    return new Response(
      JSON.stringify({ error: NOT_FOUND_MSG }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
