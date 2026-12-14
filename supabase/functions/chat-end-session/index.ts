import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { requireStaff } from "../_shared/staff-auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    const auth = await requireStaff(req);
    if (!auth.ok) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json().catch(() => ({}));
    const appointmentId = String(body?.appointment_id ?? "").trim();
    if (!appointmentId) {
      return new Response(JSON.stringify({ error: "Ongeldige aanvraag" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Verify the appointment exists and the caller is the assigned employee
    // (or an admin) before ending the session.
    const { data: appt } = await supabase
      .from("chat_appointments")
      .select("claim_id, employee_email")
      .eq("id", appointmentId)
      .maybeSingle();

    if (!appt) {
      return new Response(JSON.stringify({ error: "Afspraak niet gevonden" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const callerEmail = (auth.email ?? "").toLowerCase();
    const ownerEmail = (appt.employee_email ?? "").toLowerCase();
    if (auth.role !== "admin" && (!ownerEmail || callerEmail !== ownerEmail)) {
      return new Response(JSON.stringify({ error: "Geen toegang tot deze afspraak" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    await supabase
      .from("chat_appointments")
      .update({ ended_at: new Date().toISOString(), status: "completed" })
      .eq("id", appointmentId);

    await supabase.from("chat_messages").insert({
      appointment_id: appointmentId,
      claim_id: appt.claim_id,
      sender_role: "system",
      sender_name: "Systeem",
      message: "Het gesprek is afgesloten door de behandelaar.",
    });

    return new Response(JSON.stringify({ ok: true }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("chat-end-session err", e);
    return new Response(JSON.stringify({ error: "Serverfout" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
