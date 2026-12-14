import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { amsterdamLocalToUTC } from "../_shared/amsterdam-tz.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const MIN_HOURS_AHEAD = 3;
const MAX_APPOINTMENTS_PER_CLAIM = 3;
const DAYS_AHEAD = 3;

function normalizePlate(v: string): string {
  return (v ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}
function normalizeInvoice(v: string): string {
  return (v ?? "").trim().toUpperCase();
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
    if (!res.ok) {
      console.error("sendEmail failed", await res.text());
    }
  } catch (e) {
    console.error("sendEmail err", e);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const invoice = normalizeInvoice(body?.invoice_number ?? "");
    const plate = normalizePlate(body?.license_plate ?? "");
    const date = String(body?.appointment_date ?? "").trim(); // YYYY-MM-DD
    const time = String(body?.appointment_time ?? "").trim(); // HH:MM
    const invitationToken = String(body?.invitation_token ?? "").trim();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time) || (!invitationToken && (!invoice || !plate))) {
      return new Response(JSON.stringify({ error: "Ongeldige aanvraag" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    let validInvitation: { id: string } | null = null;
    let claim: any = null;

    if (invitationToken) {
      const { data: inv } = await supabase
        .from("chat_invitations")
        .select("id, claim_id, expires_at, used_at")
        .eq("token", invitationToken)
        .maybeSingle();

      if (!inv || inv.used_at || new Date(inv.expires_at).getTime() < Date.now()) {
        return new Response(JSON.stringify({ error: "Deze uitnodiging is ongeldig, verlopen of al gebruikt." }), {
          status: 410,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: invitedClaim } = await supabase
        .from("claims")
        .select("id, invoice_number, first_name, last_name, license_plate, assigned_to, customer_email")
        .eq("id", inv.claim_id)
        .is("deleted_at", null)
        .maybeSingle();

      if (invitedClaim) {
        claim = invitedClaim;
        validInvitation = { id: inv.id };
      }
    } else {
      const { data: claims } = await supabase
        .from("claims")
        .select("id, invoice_number, first_name, last_name, license_plate, assigned_to, customer_email")
        .is("deleted_at", null)
        .ilike("invoice_number", invoice)
        .limit(20);

      claim = (claims ?? []).find((c: any) => normalizePlate(c.license_plate) === plate);
    }

    if (!claim) {
      return new Response(JSON.stringify({ error: "Claim niet gevonden" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!claim.assigned_to) {
      return new Response(
        JSON.stringify({ error: "Uw claim heeft nog geen behandelaar. Probeer later opnieuw." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const { data: empRows } = await supabase
      .from("employees")
      .select("id, name, email, is_active, assignment_order, created_at")
      .eq("name", claim.assigned_to)
      .eq("is_active", true)
      .order("assignment_order", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: true })
      .limit(2);
    if ((empRows?.length ?? 0) > 1) {
      console.warn("book-chat-appointment: ambiguous employee name", { name: claim.assigned_to, claim_id: claim.id });
    }
    const emp = empRows?.[0];
    if (!emp) {
      return new Response(JSON.stringify({ error: "Behandelaar niet beschikbaar" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Max afspraken per claim — alleen toepassen voor zelf-geboekte (niet-uitgenodigde) afspraken
    if (!validInvitation) {
      const { data: existing } = await supabase
        .from("chat_appointments")
        .select("id")
        .eq("claim_id", claim.id)
        .neq("status", "cancelled")
        .eq("is_invited", false);
      if ((existing?.length ?? 0) >= MAX_APPOINTMENTS_PER_CLAIM) {
        return new Response(
          JSON.stringify({ error: `U kunt maximaal ${MAX_APPOINTMENTS_PER_CLAIM} chat-afspraken per claim inplannen.` }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    }

    // Validatie datum/tijd — interpreteer als Europe/Amsterdam, sla op in UTC.
    const slotDate = amsterdamLocalToUTC(date, time);
    const now = new Date();
    const minTime = new Date(now.getTime() + MIN_HOURS_AHEAD * 60 * 60 * 1000);
    if (slotDate < minTime) {
      return new Response(
        JSON.stringify({ error: `Tijdslot moet minimaal ${MIN_HOURS_AHEAD} uur in de toekomst liggen.` }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    const horizon = new Date();
    horizon.setHours(0, 0, 0, 0);
    horizon.setDate(horizon.getDate() + DAYS_AHEAD);
    if (slotDate >= horizon) {
      return new Response(
        JSON.stringify({ error: `U kunt alleen afspraken inplannen binnen ${DAYS_AHEAD} dagen.` }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Slot moet in beschikbaarheid zitten
    // Weekday van de Amsterdam-datum (slotDate is nu UTC, getDay zou UTC-dag teruggeven).
    const wd = new Date(`${date}T12:00:00Z`).getUTCDay();
    const { data: availRow } = await supabase
      .from("employee_availability")
      .select("slots")
      .eq("employee_id", emp.id)
      .eq("weekday", wd)
      .maybeSingle();
    const slots: string[] = (availRow as any)?.slots ?? [];
    if (!slots.includes(time)) {
      return new Response(JSON.stringify({ error: "Dit tijdslot is niet beschikbaar." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Slot al geboekt door deze behandelaar?
    const { data: dup } = await supabase
      .from("chat_appointments")
      .select("id")
      .eq("employee_id", emp.id)
      .eq("appointment_date", date)
      .eq("appointment_time", time)
      .neq("status", "cancelled")
      .maybeSingle();
    if (dup) {
      return new Response(JSON.stringify({ error: "Dit tijdslot is al geboekt." }), {
        status: 409,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: inserted, error: insErr } = await supabase
      .from("chat_appointments")
      .insert({
        claim_id: claim.id,
        employee_id: emp.id,
        employee_name: emp.name,
        employee_email: emp.email,
        customer_email: claim.customer_email,
        appointment_date: date,
        appointment_time: time,
        appointment_at: slotDate.toISOString(),
        status: "booked",
        is_invited: !!validInvitation,
      })
      .select("id")
      .single();
    if (insErr) {
      console.error("insert error", insErr);
      // Unique constraint (uniq_chat_appt_employee_slot) → another customer
      // just booked this exact slot in a parallel request.
      if ((insErr as { code?: string }).code === "23505") {
        return new Response(JSON.stringify({ error: "Dit tijdslot is al geboekt." }), {
          status: 409,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ error: "Inplannen mislukt" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (validInvitation) {
      await supabase
        .from("chat_invitations")
        .update({ used_at: new Date().toISOString(), used_appointment_id: inserted.id })
        .eq("id", validInvitation.id);
    }

    const niceDate = slotDate.toLocaleDateString("nl-NL", {
      weekday: "long", day: "2-digit", month: "long", year: "numeric",
    });
    const publicBaseUrl = Deno.env.get("PUBLIC_BASE_URL") ?? "https://example.com";
    const chatUrl =
      `${publicBaseUrl}/claim/chat?appointment=${inserted.id}` +
      `&inv=${encodeURIComponent(claim.invoice_number)}` +
      `&plate=${encodeURIComponent(claim.license_plate)}`;

    await sendEmail(
      "chat-appointment-booked",
      emp.email,
      `chat-appt-${inserted.id}`,
      {
        claimId: claim.id,
        invoiceNumber: claim.invoice_number,
        firstName: claim.first_name,
        lastName: claim.last_name,
        licensePlate: claim.license_plate,
        appointmentDate: niceDate,
        appointmentTime: time,
      },
    );

    if (claim.customer_email) {
      await sendEmail(
        "chat-appointment-customer-confirmation",
        claim.customer_email,
        `chat-appt-customer-${inserted.id}`,
        {
          claimId: claim.id,
          invoiceNumber: claim.invoice_number,
          firstName: claim.first_name,
          lastName: claim.last_name,
          licensePlate: claim.license_plate,
          employeeName: emp.name,
          appointmentDate: niceDate,
          appointmentTime: time,
          chatUrl,
        },
      );
    }

    return new Response(
      JSON.stringify({ ok: true, id: inserted.id, appointment_date: date, appointment_time: time }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("book-chat-appointment err", e);
    return new Response(JSON.stringify({ error: "Serverfout" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
