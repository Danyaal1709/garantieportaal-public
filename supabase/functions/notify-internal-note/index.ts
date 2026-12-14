import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { requireStaff } from "../_shared/staff-auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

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
  callerAuthorization?: string | null,
) {
  try {
    const url = `${Deno.env.get("SUPABASE_URL")}/functions/v1/send-transactional-email`;
    const functionJwt = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY");
    const apiKey = functionJwt ?? Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
    const authorization = callerAuthorization ?? (functionJwt ? `Bearer ${functionJwt}` : null);
    if (!authorization || !apiKey) {
      console.error("sendEmail missing function JWT", { templateName, recipientEmail });
      return;
    }
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": authorization,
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
  try {
    const auth = await requireStaff(req);
    if (!auth.ok) {
      return new Response(JSON.stringify({ error: "Niet geautoriseerd" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { claimId, noteId, authorEmail } = await req.json();
    const callerAuthorization = req.headers.get("Authorization");
    if (!claimId || !noteId) {
      return new Response(JSON.stringify({ error: "claimId and noteId required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: claim, error: cErr } = await supabase
      .from("claims")
      .select("id, invoice_number, first_name, last_name, license_plate")
      .eq("id", claimId)
      .maybeSingle();
    if (cErr || !claim) {
      return new Response(JSON.stringify({ error: cErr?.message ?? "claim not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: note, error: nErr } = await supabase
      .from("claim_updates")
      .select("id, update_text, created_by")
      .eq("id", noteId)
      .maybeSingle();
    if (nErr || !note) {
      return new Response(JSON.stringify({ error: nErr?.message ?? "note not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const author = (authorEmail ?? note.created_by ?? "").toLowerCase();

    const job = (async () => {
      const recipients = await getStaffRecipients(supabase, "internal_note");
      // Stuur niet naar de auteur zelf
      const filtered = recipients.filter((e) => e.toLowerCase() !== author);
      const data = {
        claimId: claim.id,
        invoiceNumber: claim.invoice_number,
        firstName: claim.first_name,
        lastName: claim.last_name,
        licensePlate: claim.license_plate,
        authorEmail: note.created_by,
        noteText: note.update_text,
      };
      const promises = filtered.map((email) =>
        sendEmail(
          "staff-internal-note",
          email,
          `staff-internal-${note.id}-${email}`,
          data,
          callerAuthorization,
        )
      );
      await Promise.allSettled(promises);
    })();

    // @ts-ignore EdgeRuntime is beschikbaar in Supabase Edge Runtime
    if (typeof EdgeRuntime !== "undefined" && EdgeRuntime.waitUntil) {
      // @ts-ignore
      EdgeRuntime.waitUntil(job);
    } else {
      await job;
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("notify-internal-note error", e);
    return new Response(JSON.stringify({ error: "Interne fout" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
