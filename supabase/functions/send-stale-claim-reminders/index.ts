import { createClient } from "https://esm.sh/@supabase/supabase-js@2.95.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const FINAL_STATUSES = ["approved", "rejected", "afgehandeld", "afgewezen", "goedgekeurd"];

function authorised(req: Request): boolean {
  const provided = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!provided) return false;
  const allowed = [
    Deno.env.get("STALE_CLAIM_REMINDER_SECRET"),
    Deno.env.get("EMAIL_WORKER_SECRET"),
    Deno.env.get("CRON_SECRET"),
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
  ].filter(Boolean);
  return allowed.includes(provided);
}

async function sendEmail(
  templateName: string,
  recipientEmail: string,
  idempotencyKey: string,
  templateData: Record<string, unknown>,
) {
  try {
    const url = `${Deno.env.get("SUPABASE_URL")}/functions/v1/send-transactional-email`;
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY");
    if (!key) return;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
        apikey: key,
      },
      body: JSON.stringify({
        template_name: templateName,
        recipient_email: recipientEmail,
        idempotency_key: idempotencyKey,
        purpose: "transactional",
        template_data: templateData,
      }),
    });
    if (!res.ok) console.error("sendEmail failed", await res.text());
  } catch (e) {
    console.error("sendEmail err", e);
  }
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("nl-NL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (!authorised(req)) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: setting } = await supabase
      .from("settings")
      .select("value")
      .eq("key", "stale_claim_update_reminder_days")
      .maybeSingle();
    const days = typeof setting?.value === "number" ? setting.value : 3;
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

    const { data: claims, error: claimErr } = await supabase
      .from("claims")
      .select("id, invoice_number, first_name, last_name, license_plate, assigned_to, created_at, status")
      .not("assigned_to", "is", null)
      .is("deleted_at", null)
      .not("status", "in", `(${FINAL_STATUSES.map((s) => `"${s}"`).join(",")})`)
      .order("created_at", { ascending: true });
    if (claimErr) throw claimErr;

    let processed = 0;
    let sent = 0;

    for (const claim of claims ?? []) {
      const { data: latestPublicUpdate } = await supabase
        .from("claim_updates")
        .select("created_at")
        .eq("claim_id", claim.id)
        .eq("is_internal", false)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      const lastPublicAt = latestPublicUpdate?.created_at ?? claim.created_at;
      if (lastPublicAt > cutoff) continue;

      const { data: recentReminder } = await supabase
        .from("audit_logs")
        .select("id")
        .eq("action", "claim.stale_reminder_sent")
        .eq("entity_type", "claim")
        .eq("entity_id", claim.id)
        .gte("created_at", cutoff)
        .maybeSingle();
      if (recentReminder) continue;

      processed++;

      const { data: assignee } = await supabase
        .from("employees")
        .select("name, email, is_active, receives_notifications")
        .eq("name", claim.assigned_to)
        .maybeSingle();

      const recipients = assignee?.email && assignee.is_active && assignee.receives_notifications
        ? [assignee.email]
        : [];
      if (recipients.length === 0) continue;

      const customerName = `${claim.first_name ?? ""} ${claim.last_name ?? ""}`.trim() || "—";
      for (const email of recipients) {
        await sendEmail(
          "staff-claim-stale-reminder",
          email,
          `stale-claim-${claim.id}-${email}-${lastPublicAt}`,
          {
            assigneeName: assignee?.name ?? claim.assigned_to,
            claimId: claim.id,
            invoiceNumber: claim.invoice_number,
            customerName,
            licensePlate: claim.license_plate,
            daysSinceUpdate: days,
            lastPublicUpdateAt: formatDate(lastPublicAt),
          },
        );
      }

      await supabase.from("audit_logs").insert({
        action: "claim.stale_reminder_sent",
        entity_type: "claim",
        entity_id: claim.id,
        actor_email: "system@stale-claim-reminder",
        new_value: {
          assigned_to: claim.assigned_to,
          last_public_update_at: lastPublicAt,
          days,
        },
      });
      sent += recipients.length;
    }

    return new Response(JSON.stringify({ ok: true, processed, sent }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("send-stale-claim-reminders error", e);
    return new Response(JSON.stringify({ error: "Serverfout" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
