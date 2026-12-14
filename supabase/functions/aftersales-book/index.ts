import { adminClient, getValidAccessToken, freeBusy, createCalendarEvent } from "../_shared/google-calendar.ts";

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
        templateName,
        recipientEmail,
        idempotencyKey,
        purpose: "transactional",
        templateData,
      }),
    });
    if (!res.ok) console.error("sendEmail failed", templateName, await res.text());
  } catch (e) {
    console.error("sendEmail err", templateName, e);
  }
}

const formatDate = (iso: string, timeZone: string) =>
  new Date(iso).toLocaleDateString("nl-NL", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone,
  });

const formatTime = (iso: string, timeZone: string) =>
  new Date(iso).toLocaleTimeString("nl-NL", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const body = await req.json().catch(() => ({}));
    const token = String(body?.token ?? "").trim();
    const employee_id = String(body?.employee_id ?? "").trim();
    const start_at = String(body?.start_at ?? "").trim();
    const end_at = String(body?.end_at ?? "").trim();
    const customer_email = String(body?.customer_email ?? "").trim();
    const customer_notes = String(body?.customer_notes ?? "").trim();

    if (!token || !employee_id || !start_at || !end_at) {
      return new Response(JSON.stringify({ error: "Verplichte velden ontbreken" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = adminClient();

    const { data: inv } = await supabase
      .from("aftersales_invitations")
      .select("id, claim_id, expires_at, used_at")
      .eq("token", token).maybeSingle();
    if (!inv) {
      return new Response(JSON.stringify({ error: "Ongeldige uitnodiging" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (inv.used_at) {
      return new Response(JSON.stringify({ error: "Deze uitnodiging is al gebruikt" }), {
        status: 410, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (new Date(inv.expires_at).getTime() < Date.now()) {
      return new Response(JSON.stringify({ error: "Uitnodiging verlopen" }), {
        status: 410, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Atomair claimen om TOCTOU race te voorkomen: alleen één gelijktijdig verzoek
    // krijgt de update door, de rest ziet used_at IS NOT NULL en faalt.
    const { data: claimedRows } = await supabase
      .from("aftersales_invitations")
      .update({ used_at: new Date().toISOString() })
      .eq("id", inv.id)
      .is("used_at", null)
      .select("id");
    if (!claimedRows || claimedRows.length === 0) {
      return new Response(JSON.stringify({ error: "Deze uitnodiging is al gebruikt" }), {
        status: 410, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    // Rollback helper: bij iedere faal-pad hieronder zetten we used_at terug op NULL.
    const releaseInvitation = async () => {
      await supabase.from("aftersales_invitations")
        .update({ used_at: null, used_appointment_id: null })
        .eq("id", inv.id);
    };

    const [{ data: emp }, { data: claim }, { data: settings }] = await Promise.all([
      supabase.from("employees").select("id, name, email").eq("id", employee_id).maybeSingle(),
      supabase.from("claims").select("id, first_name, last_name, brand, model, license_plate, invoice_number, customer_email").eq("id", inv.claim_id).maybeSingle(),
      supabase.from("aftersales_settings").select("*").eq("id", 1).maybeSingle(),
    ]);
    if (!emp || !claim) {
      await releaseInvitation();
      return new Response(JSON.stringify({ error: "Medewerker of claim niet gevonden" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const tz = settings?.timezone ?? "Europe/Amsterdam";
    const locationName = settings?.location_name ?? "VOORBEELD Aftersales";
    const locationAddress = settings?.location_address ?? "";
    const location = [locationName, locationAddress].filter(Boolean).join(", ");

    const tok = await getValidAccessToken(employee_id);

    // Re-check conflict
    const busy = await freeBusy(tok.access_token, tok.calendar_id || "primary", start_at, end_at, tz);
    if (busy.length > 0) {
      await releaseInvitation();
      return new Response(JSON.stringify({ error: "Dit tijdslot is helaas net bezet, kies een ander tijdstip." }), {
        status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const attendeeEmail = customer_email || claim.customer_email;
    const customerName = `${claim.first_name} ${claim.last_name}`.trim();
    const summary = `Aftersales afspraak — ${customerName} (${claim.license_plate})`;
    const description = [
      `Klant: ${customerName}`,
      `E-mail: ${attendeeEmail}`,
      `Voertuig: ${claim.brand} ${claim.model} — ${claim.license_plate}`,
      `Factuur: ${claim.invoice_number}`,
      customer_notes ? `\nNotitie van klant:\n${customer_notes}` : "",
    ].filter(Boolean).join("\n");

    // Stap 1: maak de DB-rij EERST aan (status 'pending'). Hierdoor blijft de
    // database de bron van waarheid; mocht de Google-event-call falen of de
    // functie crashen vóór we het event maken, dan blijft er géén verweesd
    // Google Calendar-event achter zonder bijbehorende afspraak in onze DB.
    const { data: appt, error: aerr } = await supabase
      .from("aftersales_appointments")
      .insert({
        claim_id: claim.id,
        employee_id,
        employee_name: emp.name,
        employee_email: emp.email,
        customer_email: attendeeEmail,
        start_at, end_at,
        status: "pending",
        customer_notes: customer_notes || null,
        location,
        created_via: "customer",
      })
      .select("id").single();

    if (aerr || !appt) {
      console.error("appt insert err", aerr);
      await releaseInvitation();
      return new Response(JSON.stringify({ error: "Kon afspraak niet opslaan" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Stap 2: maak het Google Calendar event aan. Bij een fout: rol de DB-rij terug.
    let event: { id: string; htmlLink: string };
    try {
      event = await createCalendarEvent(tok.access_token, tok.calendar_id || "primary", {
        summary,
        description,
        location,
        start: { dateTime: start_at, timeZone: tz },
        end: { dateTime: end_at, timeZone: tz },
        reminders: { useDefault: true },
      });
    } catch (calErr) {
      console.error("createCalendarEvent failed, rolling back appt", calErr);
      await supabase.from("aftersales_appointments").delete().eq("id", appt.id);
      await releaseInvitation();
      return new Response(
        JSON.stringify({ error: "Kon afspraak niet in agenda zetten. Probeer opnieuw." }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Stap 3: update de DB met de event-gegevens en zet status op 'booked'.
    await supabase
      .from("aftersales_appointments")
      .update({
        status: "booked",
        google_event_id: event.id,
        google_event_link: event.htmlLink,
      })
      .eq("id", appt.id);

    await supabase
      .from("aftersales_invitations")
      .update({ used_appointment_id: appt?.id ?? null })
      .eq("id", inv.id);

    const templateData = {
      claimId: claim.id,
      invoiceNumber: claim.invoice_number,
      firstName: claim.first_name,
      lastName: claim.last_name,
      licensePlate: claim.license_plate,
      employeeName: emp.name,
      appointmentDate: formatDate(start_at, tz),
      appointmentTime: formatTime(start_at, tz),
      location,
      customerNotes: customer_notes || undefined,
      googleEventLink: event.htmlLink,
    };
    await Promise.allSettled([
      attendeeEmail
        ? sendEmail(
            "aftersales-appointment-customer-confirmation",
            attendeeEmail,
            `aftersales-appt-customer-${appt.id}`,
            templateData,
          )
        : Promise.resolve(),
      emp.email
        ? sendEmail(
            "aftersales-appointment-booked-staff",
            emp.email,
            `aftersales-appt-staff-${appt.id}`,
            templateData,
          )
        : Promise.resolve(),
    ]);

    return new Response(
      JSON.stringify({ ok: true, event_link: event.htmlLink, appointment_id: appt?.id }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("aftersales-book err", e);
    return new Response(JSON.stringify({ error: "Interne fout" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
