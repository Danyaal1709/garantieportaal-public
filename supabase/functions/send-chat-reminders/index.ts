import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// Stuur een herinnering ~10 minuten voor de afspraak (window 8-12 min)
const WINDOW_MIN = 8;
const WINDOW_MAX = 12;

function authorised(req: Request): boolean {
  const provided = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!provided) return false;
  const allowed = [
    Deno.env.get("CHAT_REMINDER_SECRET"),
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
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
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

    const now = new Date();
    const lower = new Date(now.getTime() + WINDOW_MIN * 60_000).toISOString();
    const upper = new Date(now.getTime() + WINDOW_MAX * 60_000).toISOString();

    const { data: appts } = await supabase
      .from("chat_appointments")
      .select("id, claim_id, employee_name, employee_email, customer_email, appointment_at, appointment_date, appointment_time, reminder_sent_at, status")
      .gte("appointment_at", lower)
      .lte("appointment_at", upper)
      .neq("status", "cancelled")
      .is("reminder_sent_at", null);

    const list = appts ?? [];
    let sent = 0;

    const publicBaseUrl = Deno.env.get("PUBLIC_BASE_URL") ?? "https://example.com";
    const adminBaseUrl = Deno.env.get("ADMIN_BASE_URL") ?? publicBaseUrl;

    for (const a of list) {
      const { data: claim } = await supabase
        .from("claims")
        .select("invoice_number, first_name, last_name, license_plate")
        .eq("id", a.claim_id).maybeSingle();
      if (!claim) continue;

      const niceDate = new Date(a.appointment_at).toLocaleDateString("nl-NL", {
        weekday: "long", day: "2-digit", month: "long", year: "numeric",
      });
      const chatUrl = `${publicBaseUrl}/claim/chat?appointment=${a.id}&inv=${encodeURIComponent(claim.invoice_number)}&plate=${encodeURIComponent(claim.license_plate)}`;
      const adminUrl = `${adminBaseUrl}/admin/claim/${a.claim_id}?chat=${a.id}`;

      // Klant
      if (a.customer_email) {
        await sendEmail("chat-reminder-customer", a.customer_email,
          `chat-reminder-cust-${a.id}`,
          {
            firstName: claim.first_name,
            invoiceNumber: claim.invoice_number,
            employeeName: a.employee_name,
            appointmentDate: niceDate,
            appointmentTime: a.appointment_time,
            chatUrl,
          });
      }
      // Medewerker
      if (a.employee_email) {
        await sendEmail("chat-reminder-staff", a.employee_email,
          `chat-reminder-staff-${a.id}`,
          {
            employeeName: a.employee_name,
            invoiceNumber: claim.invoice_number,
            firstName: claim.first_name,
            lastName: claim.last_name,
            licensePlate: claim.license_plate,
            appointmentDate: niceDate,
            appointmentTime: a.appointment_time,
            chatUrl: adminUrl,
            claimId: a.claim_id,
          });
      }
      await supabase
        .from("chat_appointments")
        .update({ reminder_sent_at: new Date().toISOString() })
        .eq("id", a.id);
      sent++;
    }

    return new Response(JSON.stringify({ ok: true, processed: list.length, sent }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("send-chat-reminders err", e);
    return new Response(JSON.stringify({ error: "Serverfout" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
