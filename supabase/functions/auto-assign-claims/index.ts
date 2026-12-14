import { createClient } from "https://esm.sh/@supabase/supabase-js@2.95.0";
import { requireStaff } from "../_shared/staff-auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function sendEmail(
  templateName: string,
  recipientEmail: string,
  idempotencyKey: string,
  templateData: Record<string, unknown>,
) {
  try {
    const url = `${Deno.env.get("SUPABASE_URL")}/functions/v1/send-transactional-email`;
    const functionJwt = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY");
    const apiKey = functionJwt ?? Deno.env.get("SUPABASE_ANON_KEY");
    if (!functionJwt || !apiKey) {
      console.error("sendEmail missing function credentials", { templateName, recipientEmail });
      return;
    }
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${functionJwt}`,
        "apikey": apiKey,
      },
      body: JSON.stringify({ templateName, recipientEmail, idempotencyKey, templateData }),
    });
    if (!res.ok) {
      const text = await res.text();
      console.error("sendEmail non-OK", { templateName, recipientEmail, status: res.status, text });
    }
  } catch (e) {
    console.error("sendEmail failed", { templateName, recipientEmail, e });
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  // Auth: allow either an internal cron/worker call OR an admin user.
  const allowedKeys = [
    Deno.env.get("CRON_SECRET"),
    Deno.env.get("EMAIL_WORKER_SECRET"),
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
  ].filter(Boolean);
  const provided = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  const isCron = !!provided && allowedKeys.includes(provided);
  let isAdmin = false;
  if (!isCron) {
    const auth = await requireStaff(req, { adminOnly: true });
    if (!auth.ok) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    isAdmin = true;
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  try {
    // test_mode is admin-only; cron invocations always use the cutoff.
    let testMode = false;
    if (isAdmin && req.method === "POST") {
      try {
        const body = await req.json();
        testMode = body?.test_mode === true;
      } catch {
        // geen body, geen probleem
      }
    }

    // 1. Setting: na hoeveel uur auto-toewijzen
    const { data: setting } = await supabase
      .from("settings")
      .select("value")
      .eq("key", "auto_assign_after_hours")
      .maybeSingle();
    const hours = typeof setting?.value === "number" ? setting.value : 24;
    const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

    // 2. Onbehandelde claims
    let claimsQuery = supabase
      .from("claims")
      .select("id, invoice_number, created_at, first_name, last_name, customer_email, license_plate")
      .is("assigned_to", null)
      .eq("status", "submitted")
      .is("deleted_at", null);
    if (!testMode) {
      claimsQuery = claimsQuery.lt("created_at", cutoff);
    }
    const { data: claims, error: claimsErr } = await claimsQuery.order("created_at", { ascending: true });

    if (claimsErr) throw claimsErr;
    if (!claims || claims.length === 0) {
      return new Response(JSON.stringify({ assigned: 0, message: "Geen claims om toe te wijzen" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 3. Medewerkers in rangschikking
    const { data: employees, error: empErr } = await supabase
      .from("employees")
      .select("id, name, email, max_active_claims, assignment_order")
      .eq("is_active", true)
      .not("assignment_order", "is", null)
      .order("assignment_order", { ascending: true });

    if (empErr) throw empErr;
    if (!employees || employees.length === 0) {
      return new Response(JSON.stringify({ assigned: 0, message: "Geen medewerkers in rangschikking" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 4. Tel huidige actieve claims per medewerker
    const finalStatuses = ["approved", "rejected", "afgehandeld", "afgewezen", "goedgekeurd"];
    const { data: activeClaims } = await supabase
      .from("claims")
      .select("assigned_to")
      .not("assigned_to", "is", null)
      .is("deleted_at", null)
      .not("status", "in", `(${finalStatuses.map((s) => `"${s}"`).join(",")})`);

    const counts = new Map<string, number>();
    (activeClaims ?? []).forEach((c) => {
      if (c.assigned_to) counts.set(c.assigned_to, (counts.get(c.assigned_to) ?? 0) + 1);
    });

    let assignedCount = 0;
    const log: Array<{ claim: string; assignee: string }> = [];

    for (const claim of claims) {
      const target = employees.find((e) => (counts.get(e.name) ?? 0) < (e.max_active_claims ?? 5));
      if (!target) continue;

      const { error: updErr } = await supabase
        .from("claims")
        .update({ assigned_to: target.name, status: "in_progress" })
        .eq("id", claim.id);

      if (updErr) {
        console.error("Update fout:", updErr);
        continue;
      }

      await supabase.from("claim_updates").insert({
        claim_id: claim.id,
        update_text: `Automatisch toegewezen aan ${target.name} (geen behandelaar binnen ${hours} uur).`,
        created_by: "Systeem",
        is_internal: true,
      });

      await supabase.from("audit_logs").insert({
        action: "claim.auto_assigned",
        entity_type: "claim",
        entity_id: claim.id,
        actor_email: "system@auto-assign",
        new_value: { assigned_to: target.name, hours_waited: hours },
      });

      // Mail naar de toegewezen medewerker
      if (target.email) {
        await sendEmail(
          "staff-claim-auto-assigned",
          target.email,
          `auto-assign-${claim.id}-${target.id}`,
          {
            assigneeName: target.name,
            claimId: claim.id,
            invoiceNumber: claim.invoice_number,
            customerName: `${claim.first_name ?? ""} ${claim.last_name ?? ""}`.trim() || "—",
            licensePlate: claim.license_plate,
            hoursWaited: hours,
          },
        );
      }

      counts.set(target.name, (counts.get(target.name) ?? 0) + 1);
      assignedCount++;
      log.push({ claim: claim.invoice_number, assignee: target.name });
    }

    return new Response(JSON.stringify({ assigned: assignedCount, total_eligible: claims.length, log }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("auto-assign-claims error:", e);
    return new Response(JSON.stringify({ error: "Interne fout" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
