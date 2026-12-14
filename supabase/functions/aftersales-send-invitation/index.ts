import { adminClient } from "../_shared/google-calendar.ts";
import { requireStaff } from "../_shared/staff-auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const DEFAULT_PUBLIC_BASE_URL = "https://example.com";
const PATH = "/aftersales/boeken";

function genToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function sendEmail(templateName: string, recipientEmail: string, idempotencyKey: string, templateData: Record<string, unknown>) {
  try {
    const url = `${Deno.env.get("SUPABASE_URL")}/functions/v1/send-transactional-email`;
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY");
    if (!key) return;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}`, apikey: key },
      body: JSON.stringify({ templateName, recipientEmail, idempotencyKey, purpose: "transactional", templateData }),
    });
    if (!res.ok) console.error("sendEmail failed", await res.text());
  } catch (e) { console.error("sendEmail err", e); }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const staff = await requireStaff(req);
    if (!staff.ok) {
      return new Response(JSON.stringify({ error: "Niet geautoriseerd" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json().catch(() => ({}));
    const claim_id = String(body?.claim_id ?? "").trim();
    const actor = staff.email ?? (String(body?.actor_email ?? "").trim() || "admin");
    if (!claim_id) {
      return new Response(JSON.stringify({ error: "claim_id vereist" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = adminClient();
    const { data: claim } = await supabase
      .from("claims")
      .select("id, invoice_number, license_plate, first_name, last_name, customer_email, assigned_to")
      .eq("id", claim_id).is("deleted_at", null).maybeSingle();
    if (!claim) {
      return new Response(JSON.stringify({ error: "Claim niet gevonden" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!claim.customer_email) {
      return new Response(JSON.stringify({ error: "Geen e-mailadres bekend voor deze klant" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const token = genToken();
    const { data: inv, error } = await supabase
      .from("aftersales_invitations")
      .insert({ claim_id: claim.id, token, created_by: actor, recipient_email: claim.customer_email })
      .select("id, token, expires_at").single();
    if (error || !inv) {
      console.error("invite insert err", error);
      return new Response(JSON.stringify({ error: "Kon uitnodiging niet aanmaken" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const publicBaseUrl = Deno.env.get("PUBLIC_BASE_URL") ?? DEFAULT_PUBLIC_BASE_URL;
    const inviteUrl = `${publicBaseUrl}${PATH}/${encodeURIComponent(token)}`;

    await sendEmail("aftersales-invitation-customer", claim.customer_email, `aftersales-invite-${inv.id}`, {
      firstName: claim.first_name,
      invoiceNumber: claim.invoice_number,
      licensePlate: claim.license_plate,
      employeeName: claim.assigned_to ?? undefined,
      inviteUrl,
    });

    return new Response(JSON.stringify({ ok: true, id: inv.id, expires_at: inv.expires_at, invite_url: inviteUrl }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("aftersales-send-invitation err", e);
    return new Response(JSON.stringify({ error: "Interne fout" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
