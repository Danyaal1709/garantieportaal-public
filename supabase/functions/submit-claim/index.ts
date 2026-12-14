import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const HARD_BLOCK_MSG_DUPLICATE =
  "Er bestaat al een claim met dit factuurnummer. Heeft u al eerder een claim ingediend? Controleer de status van uw claim via de statuspagina.";
const HARD_BLOCK_MSG_IP =
  "U kunt momenteel geen claim indienen. Probeer het later opnieuw.";
const HARD_BLOCK_MSG_FORM_DISABLED =
  "Het claimformulier is tijdelijk niet beschikbaar. Probeer het later opnieuw.";
const SOFT_BLOCK_MSG =
  "Er is iets misgegaan bij het verwerken van uw claim. Controleer uw gegevens en probeer het opnieuw.";

// Geen hardcoded fallback medewerker-mailadressen meer (privacy).
// Als er geen ontvangers in notification_recipients staan, worden er geen mails verstuurd.

type Payload = {
  invoice_number: string;
  first_name: string;
  last_name: string;
  customer_email: string;
  phone_number?: string;
  brand: string;
  model: string;
  license_plate: string;
  mileage_km?: number | string | null;
  claim_description: string;
  incident_date: string;
  incident_country: string;
  attachment_urls?: string[];
};

type SpamRules = {
  max_claims_per_email_per_day: number;
  max_attempts_per_ip_per_hour: number;
  ip_block_duration_hours: number;
  min_description_length: number;
  detect_repeated_chars: boolean;
  detect_many_digits: boolean;
  check_first_equals_last: boolean;
};

const DEFAULT_RULES: SpamRules = {
  max_claims_per_email_per_day: 3,
  max_attempts_per_ip_per_hour: 5,
  ip_block_duration_hours: 24,
  min_description_length: 20,
  detect_repeated_chars: true,
  detect_many_digits: true,
  check_first_equals_last: true,
};

const repeatedPatternRegex = /(.{3,})\1{2,}/i;
const singleCharSpamRegex = /(.)\1{5,}/i;

function detectSoftReason(p: Payload, rules: SpamRules): string | null {
  const desc = (p.claim_description ?? "").trim();
  if (rules.detect_repeated_chars && (repeatedPatternRegex.test(desc) || singleCharSpamRegex.test(desc))) {
    return "Herhalende tekens in claimomschrijving";
  }
  if (rules.detect_many_digits) {
    const digits = (desc.match(/\d/g) ?? []).length;
    if (desc.length > 0 && digits / desc.length > 0.5) {
      return "Claimomschrijving bestaat voor >50% uit cijfers";
    }
  }
  if (
    rules.check_first_equals_last &&
    p.first_name && p.last_name &&
    p.first_name.trim().toLowerCase() === p.last_name.trim().toLowerCase()
  ) {
    return "Voornaam en achternaam zijn identiek";
  }
  return null;
}

async function getStaffRecipients(
  supabase: ReturnType<typeof createClient>,
  notificationType: string,
): Promise<string[]> {
  // Haal ontvangers op die actief zijn en notificaties willen ontvangen voor dit type
  const { data } = await supabase
    .from("notification_recipients")
    .select("employee_id, employees!inner(email, is_active, receives_notifications)")
    .eq("notification_type", notificationType);
  const emails = (data ?? [])
    .map((r: any) => r.employees)
    .filter((e: any) => e && e.is_active && e.receives_notifications)
    .map((e: any) => e.email as string);
  if (emails.length === 0) {
    console.warn("getStaffRecipients: no recipients configured", { notificationType });
  }
  return emails;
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  // Prefer cf-connecting-ip (set by Cloudflare/Supabase edge, not spoofable by
  // the client) before falling back to x-forwarded-for. With the original order
  // an attacker could send their own x-forwarded-for header to bypass the
  // per-IP rate limit.
  const ip =
    req.headers.get("cf-connecting-ip") ??
    req.headers.get("x-real-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
    "unknown";

  let payload: Payload;
  try {
    payload = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: SOFT_BLOCK_MSG }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // 0. Check of formulier aan staat
  const { data: formSetting } = await supabase
    .from("settings").select("value").eq("key", "form_enabled").maybeSingle();
  const formEnabled = formSetting?.value === false ? false : true;
  if (!formEnabled) {
    return new Response(
      JSON.stringify({ error: HARD_BLOCK_MSG_FORM_DISABLED, code: "form_disabled" }),
      { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }

  // Laad spamregels (val terug op defaults)
  const { data: rulesRow } = await supabase.from("spam_rules").select("*").eq("id", 1).maybeSingle();
  const rules: SpamRules = { ...DEFAULT_RULES, ...(rulesRow as Partial<SpamRules> | null) };

  const logSpam = async (reason: string, blocked = false) => {
    await supabase.from("spam_logs").insert({
      ip_address: ip,
      trigger_reason: reason,
      submitted_data: payload as unknown as Record<string, unknown>,
      is_blocked: blocked,
    });
  };

  try {
    // 1a. Check actieve blokkade in nieuwe blocked_ips tabel (handmatig + permanent)
    const nowIso = new Date().toISOString();
    const { data: hardBlock } = await supabase
      .from("blocked_ips")
      .select("id, is_permanent, expires_at")
      .eq("ip_address", ip)
      .limit(1);
    if (hardBlock && hardBlock.length > 0) {
      const b = hardBlock[0];
      if (b.is_permanent || (b.expires_at && b.expires_at > nowIso)) {
        return new Response(
          JSON.stringify({ error: HARD_BLOCK_MSG_IP, code: "ip_blocked" }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    }

    // 1b. Check oude spam_logs blokkade (binnen blokkeertijd)
    const blockMs = rules.ip_block_duration_hours * 60 * 60 * 1000;
    const blockSince = new Date(Date.now() - blockMs).toISOString();
    const { data: blockedRows } = await supabase
      .from("spam_logs")
      .select("id")
      .eq("ip_address", ip)
      .eq("is_blocked", true)
      .gte("created_at", blockSince)
      .limit(1);

    if (blockedRows && blockedRows.length > 0) {
      return new Response(
        JSON.stringify({ error: HARD_BLOCK_MSG_IP, code: "ip_blocked" }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // 2. Hard block: dubbel factuurnummer
    const { data: existing } = await supabase
      .from("claims")
      .select("id")
      .eq("invoice_number", payload.invoice_number)
      .limit(1);

    if (existing && existing.length > 0) {
      return new Response(
        JSON.stringify({ error: HARD_BLOCK_MSG_DUPLICATE, code: "duplicate" }),
        { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // 2b. Min lengte omschrijving
    if ((payload.claim_description ?? "").trim().length < rules.min_description_length) {
      return new Response(
        JSON.stringify({ error: SOFT_BLOCK_MSG, code: "too_short" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // 3. Soft block: pattern checks
    const softReason = detectSoftReason(payload, rules);
    if (softReason) {
      await logSpam(softReason, false);
      await maybeBlockIp(supabase, ip, rules);
      return new Response(
        JSON.stringify({ error: SOFT_BLOCK_MSG, code: "soft_block" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // 4. Soft block: zelfde e-mail >= max claims per dag
    const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { count: emailCount } = await supabase
      .from("claims")
      .select("id", { count: "exact", head: true })
      .eq("customer_email", payload.customer_email)
      .gte("created_at", dayAgo);

    if ((emailCount ?? 0) >= rules.max_claims_per_email_per_day) {
      await logSpam(`E-mailadres heeft >=${rules.max_claims_per_email_per_day} claims in 24u`, false);
      await maybeBlockIp(supabase, ip, rules);
      return new Response(
        JSON.stringify({ error: SOFT_BLOCK_MSG, code: "soft_block" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // 4b. Validate attachment paths — must live in pending/<ts>_<INVOICE>/...
    // Without this an attacker can list arbitrary bucket paths in
    // attachment_urls and have them attached to their own claim, then read
    // them out via sign-attachment.
    const invoiceNorm = String(payload.invoice_number ?? "").trim().toUpperCase();
    const safeAttachments: string[] = [];
    if (Array.isArray(payload.attachment_urls)) {
      for (const raw of payload.attachment_urls) {
        if (typeof raw !== "string") continue;
        const path = raw.replace(/^\/+/, "");
        if (path.includes("..") || path.includes("//")) continue;
        if (!path.startsWith("pending/")) continue;
        const segs = path.split("/");
        if (segs.length < 3) continue;
        const folder = segs[1];
        const sep = folder.indexOf("_");
        if (sep < 0) continue;
        const folderInvoice = folder.slice(sep + 1).toUpperCase();
        if (folderInvoice !== invoiceNorm) continue;
        safeAttachments.push(path);
      }
    }

    // 5. Insert
    const { data: claim, error: insertErr } = await supabase
      .from("claims")
      .insert({
        invoice_number: payload.invoice_number,
        first_name: payload.first_name,
        last_name: payload.last_name,
        customer_email: payload.customer_email,
        phone_number: payload.phone_number ?? null,
        brand: payload.brand,
        model: payload.model,
        license_plate: payload.license_plate,
        mileage_km: payload.mileage_km != null && payload.mileage_km !== ""
          ? Number(payload.mileage_km)
          : null,
        claim_description: payload.claim_description,
        incident_date: payload.incident_date,
        incident_country: payload.incident_country,
        attachment_urls: safeAttachments.length ? safeAttachments : null,
      })
      .select("id, invoice_number")
      .single();

    if (insertErr || !claim) {
      console.error("submit-claim insert failed", {
        message: insertErr?.message,
        details: insertErr?.details,
        hint: insertErr?.hint,
        code: insertErr?.code,
      });
      return new Response(
        JSON.stringify({ error: SOFT_BLOCK_MSG, code: "insert_failed" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // 6 + 7. Bevestiging klant + staff notificaties (parallel, in achtergrond
    // zodat de HTTP-response niet wacht en geen mails worden afgekapt door
    // edge runtime limits).
    const emailJob = (async () => {
      const customerPromise = sendEmail(
        "claim-submitted",
        payload.customer_email,
        `claim-submitted-${claim.id}`,
        {
          firstName: payload.first_name,
          lastName: payload.last_name,
          invoiceNumber: claim.invoice_number,
          licensePlate: payload.license_plate,
          brand_: payload.brand,
          model: payload.model,
        },
      );

      const staffEmails = await getStaffRecipients(supabase, "new_claim");
      const staffData = {
        claimId: claim.id,
        invoiceNumber: claim.invoice_number,
        firstName: payload.first_name,
        lastName: payload.last_name,
        customerEmail: payload.customer_email,
        licensePlate: payload.license_plate,
        brand_: payload.brand,
        model: payload.model,
        incidentDate: payload.incident_date,
        incidentCountry: payload.incident_country,
        description: payload.claim_description,
      };
      const staffPromises = staffEmails.map((staffEmail) =>
        sendEmail(
          "staff-new-claim",
          staffEmail,
          `staff-new-${claim.id}-${staffEmail}`,
          staffData,
        )
      );

      await Promise.allSettled([customerPromise, ...staffPromises]);
    })();

    // @ts-ignore EdgeRuntime is beschikbaar in Supabase Edge Functions
    if (typeof EdgeRuntime !== "undefined" && EdgeRuntime.waitUntil) {
      // @ts-ignore
      EdgeRuntime.waitUntil(emailJob);
    } else {
      await emailJob;
    }

    return new Response(
      JSON.stringify({ id: claim.id, invoice_number: claim.invoice_number }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("submit-claim error", e);
    return new Response(JSON.stringify({ error: SOFT_BLOCK_MSG, code: "server_error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

async function maybeBlockIp(
  supabase: ReturnType<typeof createClient>,
  ip: string,
  rules: SpamRules,
) {
  if (ip === "unknown") return;
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { data: recent, count } = await supabase
    .from("spam_logs")
    .select("trigger_reason", { count: "exact" })
    .eq("ip_address", ip)
    .gte("created_at", hourAgo);
  if ((count ?? 0) >= rules.max_attempts_per_ip_per_hour) {
    await supabase.from("spam_logs").insert({
      ip_address: ip,
      trigger_reason: `IP geblokkeerd: >=${rules.max_attempts_per_ip_per_hour} verdachte pogingen in 60 min`,
      submitted_data: null,
      is_blocked: true,
    });
    // Voeg ook toe aan blocked_ips tabel
    await supabase.from("blocked_ips").upsert({
      ip_address: ip,
      reason: `Automatisch geblokkeerd na ${count} verdachte pogingen`,
      is_permanent: false,
      expires_at: new Date(Date.now() + rules.ip_block_duration_hours * 60 * 60 * 1000).toISOString(),
      blocked_by: "system",
    }, { onConflict: "ip_address" });

    const triggeredRules = Array.from(
      new Set((recent ?? []).map((r) => r.trigger_reason as string)),
    );
    const hourBucket = Math.floor(Date.now() / (60 * 60 * 1000));
    const staffEmails = await getStaffRecipients(supabase, "ip_blocked");
    for (const staffEmail of staffEmails) {
      await sendEmail(
        "staff-ip-blocked",
        staffEmail,
        `staff-ipblock-${ip}-${hourBucket}-${staffEmail}`,
        { ipAddress: ip, attemptCount: count ?? 0, triggeredRules },
      );
    }
  }
}
