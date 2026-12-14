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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    const body = await req.json().catch(() => ({}));
    const appointmentId = String(body?.appointment_id ?? "").trim();
    const viewerRole = String(body?.viewer_role ?? "").trim();
    const invoice = normalizeInvoice(body?.invoice_number ?? "");
    const plate = normalizePlate(body?.license_plate ?? "");
    if (!appointmentId) {
      return new Response(JSON.stringify({ error: "Ongeldige aanvraag" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: appt } = await supabase
      .from("chat_appointments")
      .select("id, claim_id, employee_name, appointment_at, status, started_at, ended_at")
      .eq("id", appointmentId)
      .maybeSingle();
    if (!appt) {
      return new Response(JSON.stringify({ error: "Afspraak niet gevonden" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // auth: admin alleen wanneer expliciet als admin geopend EN echt staff/admin rol heeft
    let isAdmin = false;
    if (viewerRole === "admin") {
      const authCheck = await requireStaff(req);
      isAdmin = authCheck.ok;
    }
    if (!isAdmin) {
      const { data: claim } = await supabase
        .from("claims").select("invoice_number, license_plate")
        .eq("id", appt.claim_id).maybeSingle();
      if (
        !claim ||
        normalizeInvoice(claim.invoice_number) !== invoice ||
        normalizePlate(claim.license_plate) !== plate
      ) {
        return new Response(JSON.stringify({ error: "Niet geautoriseerd" }), {
          status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (appt.ended_at) {
        return new Response(JSON.stringify({ error: "Dit gesprek is afgesloten" }), {
          status: 410, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const { data: msgs } = await supabase
      .from("chat_messages")
      .select("id, sender_role, sender_name, message, created_at")
      .eq("appointment_id", appointmentId)
      .order("created_at", { ascending: true });

    return new Response(
      JSON.stringify({ ok: true, appointment: appt, messages: msgs ?? [] }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("chat-get-messages err", e);
    return new Response(JSON.stringify({ error: "Serverfout" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
