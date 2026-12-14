import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { requireStaff } from "../_shared/staff-auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

function normalizePlate(v: string): string {
  return (v ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}
function normalizeInvoice(v: string): string {
  return (v ?? "").trim().toUpperCase();
}

// Chat is geldig: vanaf 5 min vóór tot 2 uur na de afspraak (zolang niet expliciet ended)
const CHAT_OPEN_BEFORE_MIN = 5;
const CHAT_OPEN_AFTER_MIN = 120;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    const body = await req.json().catch(() => ({}));
    const appointmentId = String(body?.appointment_id ?? "").trim();
    const messageRaw = String(body?.message ?? "").trim();
    const role = String(body?.role ?? "").trim(); // "customer" | "admin"
    const invoice = normalizeInvoice(body?.invoice_number ?? "");
    const plate = normalizePlate(body?.license_plate ?? "");

    if (!appointmentId || !messageRaw || !["customer", "admin"].includes(role)) {
      return new Response(JSON.stringify({ error: "Ongeldige aanvraag" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (messageRaw.length > 4000) {
      return new Response(JSON.stringify({ error: "Bericht te lang" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: appt } = await supabase
      .from("chat_appointments")
      .select("id, claim_id, employee_name, appointment_at, status, ended_at")
      .eq("id", appointmentId)
      .maybeSingle();
    if (!appt) {
      return new Response(JSON.stringify({ error: "Afspraak niet gevonden" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let senderName = "Medewerker";

    if (role === "customer") {
      // Verifieer klant via factuur+kenteken op claim
      const { data: claim } = await supabase
        .from("claims")
        .select("id, invoice_number, license_plate, first_name, last_name")
        .eq("id", appt.claim_id)
        .maybeSingle();
      if (
        !claim ||
        normalizeInvoice(claim.invoice_number) !== invoice ||
        normalizePlate(claim.license_plate) !== plate
      ) {
        return new Response(JSON.stringify({ error: "Niet geautoriseerd" }), {
          status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      senderName = `${claim.first_name} ${claim.last_name}`.trim() || "Klant";
    } else {
      // admin: vereist staff/admin rol (niet alleen een geldige JWT)
      const authCheck = await requireStaff(req);
      if (!authCheck.ok) {
        return new Response(JSON.stringify({ error: "Geen toegang" }), {
          status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const email = (authCheck.email ?? "").toLowerCase();
      const { data: emp } = await supabase
        .from("employees")
        .select("name").eq("email", email).maybeSingle();
      senderName = appt.employee_name ?? emp?.name ?? email;
    }

    // Tijdvenster check (alleen voor klant strikt; admin mag altijd)
    if (role === "customer") {
      const apptAt = new Date(appt.appointment_at).getTime();
      const now = Date.now();
      const open = now >= apptAt - CHAT_OPEN_BEFORE_MIN * 60_000 &&
                   now <= apptAt + CHAT_OPEN_AFTER_MIN * 60_000;
      if (!open || appt.ended_at) {
        return new Response(JSON.stringify({ error: "Chat is niet geopend" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // Markeer started_at als dit het eerste bericht is
    const { data: existing } = await supabase
      .from("chat_messages")
      .select("id").eq("appointment_id", appointmentId).limit(1);
    if ((existing?.length ?? 0) === 0) {
      await supabase
        .from("chat_appointments")
        .update({ started_at: new Date().toISOString(), status: "in_progress" })
        .eq("id", appointmentId);
    }

    const { data: inserted, error: insErr } = await supabase
      .from("chat_messages")
      .insert({
        appointment_id: appointmentId,
        claim_id: appt.claim_id,
        sender_role: role,
        sender_name: senderName,
        message: messageRaw,
      })
      .select("id, created_at")
      .single();
    if (insErr) {
      return new Response(JSON.stringify({ error: "Versturen mislukt" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(
      JSON.stringify({ ok: true, id: inserted.id, created_at: inserted.created_at, sender_name: senderName }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("chat-send-message err", e);
    return new Response(JSON.stringify({ error: "Serverfout" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
