import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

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

async function getStaffRecipients(
  supabase: ReturnType<typeof createClient>,
  notificationType: string,
): Promise<string[]> {
  const { data } = await supabase
    .from("notification_recipients")
    .select("employee_id, employees!inner(email, is_active, receives_notifications)")
    .eq("notification_type", notificationType);
  return (data ?? [])
    .map((r: any) => r.employees)
    .filter((e: any) => e && e.is_active && e.receives_notifications)
    .map((e: any) => e.email as string);
}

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

function getClientIp(req: Request): string {
  return (
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-real-ip") ||
    (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() ||
    "unknown"
  );
}

const MAX_RESPONSES_PER_IP_PER_HOUR = 30;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const ip = getClientIp(req);
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count: recentFails } = await supabase
      .from("lookup_attempts")
      .select("id", { count: "exact", head: true })
      .eq("ip_address", ip)
      .eq("source", "customer_response")
      .eq("success", false)
      .gte("attempted_at", oneHourAgo);
    if ((recentFails ?? 0) >= MAX_RESPONSES_PER_IP_PER_HOUR) {
      return new Response(JSON.stringify({ error: "Te veel pogingen, probeer later opnieuw." }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json().catch(() => ({}));
    const invoiceRaw = (body?.invoice_number ?? "").toString().trim();
    const plateRaw = (body?.license_plate ?? "").toString().trim();
    const responseText = (body?.response_text ?? "").toString().trim();
    const attachmentUrls: string[] = Array.isArray(body?.attachment_urls)
      ? body.attachment_urls.filter((x: unknown) => typeof x === "string")
      : [];

    if (!invoiceRaw || !plateRaw) {
      return new Response(JSON.stringify({ error: "Factuurnummer en kenteken zijn verplicht." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (responseText.length < 10) {
      return new Response(JSON.stringify({ error: "Bericht moet minimaal 10 tekens bevatten." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (responseText.length > 2000) {
      return new Response(JSON.stringify({ error: "Bericht mag maximaal 2000 tekens bevatten." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (attachmentUrls.length > 10) {
      return new Response(JSON.stringify({ error: "Maximaal 10 bijlagen toegestaan." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const invoice = normalizeInvoice(invoiceRaw);
    const plateNorm = normalizePlate(plateRaw);

    const { data: candidates } = await supabase
      .from("claims")
      .select("id, invoice_number, license_plate, first_name, last_name, attachment_urls, customer_response_requested_at, customer_response_submitted_at")
      .is("deleted_at", null)
      .ilike("invoice_number", invoice)
      .limit(20);

    const claim = (candidates ?? []).find(
      (c: any) => normalizePlate(c.license_plate) === plateNorm,
    );

    if (!claim) {
      await supabase.from("lookup_attempts").insert({ ip_address: ip, success: false, source: "customer_response" });
      return new Response(JSON.stringify({ error: "Claim niet gevonden." }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Valideer dat alle attachment paden in deze claim's customer-responses folder zitten.
    // Voorkomt dat een klant paden van andere claims injecteert.
    const expectedPrefix = `customer-responses/${claim.invoice_number}/`.toLowerCase();
    const invalidPath = attachmentUrls.find((p) => {
      const lower = p.toLowerCase();
      if (lower.includes("..")) return true;
      return !lower.startsWith(expectedPrefix);
    });
    if (invalidPath) {
      console.warn("submit-customer-response invalid attachment path", { invalidPath, claimId: claim.id });
      return new Response(JSON.stringify({ error: "Ongeldige bijlage." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!claim.customer_response_requested_at || claim.customer_response_submitted_at) {
      return new Response(
        JSON.stringify({ error: "Er staat momenteel geen verzoek open om te reageren." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Bouw update tekst — vermeld alleen het AANTAL bijlagen, geen interne
    // storage-paden in de zichtbare update_text. De paden zelf worden netjes
    // toegevoegd aan claims.attachment_urls hieronder en zijn daar via de
    // bestaande Bijlagen-sectie toegankelijk.
    const attachmentSuffix = attachmentUrls.length > 0
      ? `\n\n(${attachmentUrls.length} ${attachmentUrls.length === 1 ? "bijlage" : "bijlagen"} toegevoegd door klant)`
      : "";
    const fullUpdateText = `${responseText}${attachmentSuffix}`;

    const { data: insertedUpdate, error: insErr } = await supabase
      .from("claim_updates")
      .insert({
        claim_id: claim.id,
        update_text: fullUpdateText,
        created_by: "Klant",
        is_internal: false,
        is_final: false,
      })
      .select("id")
      .single();
    if (insErr || !insertedUpdate) {
      console.error("insert claim_update failed", insErr);
      return new Response(JSON.stringify({ error: "Kon reactie niet opslaan." }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Voeg bijlagen toe aan claims.attachment_urls
    const merged = [
      ...((claim.attachment_urls as string[] | null) ?? []),
      ...attachmentUrls,
    ];
    const { error: updErr } = await supabase
      .from("claims")
      .update({
        attachment_urls: merged,
        customer_response_submitted_at: new Date().toISOString(),
      })
      .eq("id", claim.id);
    if (updErr) {
      console.error("update claim failed", updErr);
    }

    // Notificeer admins (in achtergrond)
    const notifyJob = (async () => {
      const recipients = await getStaffRecipients(supabase, "customer_response");
      const data = {
        claimId: claim.id,
        invoiceNumber: claim.invoice_number,
        firstName: claim.first_name,
        lastName: claim.last_name,
        licensePlate: claim.license_plate,
        responseText,
        attachmentCount: attachmentUrls.length,
      };
      const promises = recipients.map((email) =>
        sendEmail(
          "staff-customer-response",
          email,
          `staff-customer-response-${insertedUpdate.id}-${email}`,
          data,
        )
      );
      await Promise.allSettled(promises);
    })();

    // @ts-ignore EdgeRuntime
    if (typeof EdgeRuntime !== "undefined" && EdgeRuntime.waitUntil) {
      // @ts-ignore
      EdgeRuntime.waitUntil(notifyJob);
    } else {
      await notifyJob;
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("submit-customer-response error", e);
    return new Response(JSON.stringify({ error: "Er is een interne fout opgetreden. Probeer het later opnieuw." }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
