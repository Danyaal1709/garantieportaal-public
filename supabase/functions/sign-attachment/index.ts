// Signs a temporary URL for a file in the private `claim-attachments` bucket.
// Authorization model:
//  - Staff/admin (valid JWT + user_roles) → may sign ANY path.
//  - Anonymous customer → must include { invoice_number, license_plate } in the
//    body. The function looks up the claim and verifies that the requested
//    path actually belongs to that claim (based on the upload-path scheme).
//
// Path scheme (see ClaimNew.tsx / ClaimStatus.tsx / ChatRoom.tsx / AdminClaimDetail.tsx):
//   pending/<ts>_<INVOICE>/...          ← claim submission attachments
//   customer-responses/<INVOICE>/...    ← customer reply attachments
//   sale-documents/<CLAIM_ID>/...       ← staff-uploaded sale documents
//   chat/<APPOINTMENT_ID>/...           ← chat attachments (link via chat_appointments)
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const BUCKET = "claim-attachments";
const SIGN_TTL_SECONDS = 60 * 60; // 1 hour – signed URLs are short-lived now that we always re-sign.

const PUBLIC_URL_RE = /\/storage\/v1\/object\/(public|sign)\/claim-attachments\/(.+?)(?:\?|$)/;

function extractPath(input: string): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (!trimmed.startsWith("http")) return trimmed.replace(/^\/+/, "");
  const m = trimmed.match(PUBLIC_URL_RE);
  if (m) return decodeURIComponent(m[2]);
  return null;
}

function normalizeInvoice(v: string): string {
  return (v ?? "").trim().toUpperCase();
}
function normalizePlate(v: string): string {
  return (v ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function unauthorized(msg = "Niet geautoriseerd voor dit bestand") {
  return new Response(JSON.stringify({ error: msg }), {
    status: 403,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function isStaffCaller(req: Request, admin: ReturnType<typeof createClient>): Promise<boolean> {
  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) return false;
  const userClient = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: userRes, error } = await userClient.auth.getUser();
  if (error || !userRes?.user) return false;
  const { data: roles } = await admin
    .from("user_roles")
    .select("role")
    .eq("user_id", userRes.user.id);
  const found = (roles ?? []).map((r: any) => String(r.role));
  return found.includes("staff") || found.includes("admin");
}

/** Returns true iff the bucket path provably belongs to the given claim. */
async function pathBelongsToClaim(
  admin: ReturnType<typeof createClient>,
  path: string,
  claim: { id: string; invoice_number: string },
): Promise<boolean> {
  const invoice = normalizeInvoice(claim.invoice_number);
  const lower = path.toLowerCase();

  if (lower.startsWith("pending/")) {
    // pending/<ts>_<INVOICE>/...
    const segs = path.split("/");
    if (segs.length < 3) return false;
    const folder = segs[1];
    const sep = folder.indexOf("_");
    if (sep < 0) return false;
    return normalizeInvoice(folder.slice(sep + 1)) === invoice;
  }
  if (lower.startsWith("customer-responses/")) {
    const segs = path.split("/");
    if (segs.length < 3) return false;
    return normalizeInvoice(segs[1]) === invoice;
  }
  if (lower.startsWith("sale-documents/")) {
    const segs = path.split("/");
    if (segs.length < 3) return false;
    return segs[1] === claim.id;
  }
  if (lower.startsWith("chat/")) {
    const segs = path.split("/");
    if (segs.length < 3) return false;
    const apptId = segs[1];
    // Only allow UUID-looking ids to avoid scanning the whole table for weird input.
    if (!/^[0-9a-f-]{36}$/i.test(apptId)) return false;
    const { data: appt } = await admin
      .from("chat_appointments")
      .select("claim_id")
      .eq("id", apptId)
      .maybeSingle();
    return !!appt && appt.claim_id === claim.id;
  }
  return false;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const body = await req.json().catch(() => ({}));
    const raw = body?.path ?? body?.url;
    if (typeof raw !== "string") {
      return new Response(JSON.stringify({ error: "Missing path" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const path = extractPath(raw);
    if (!path || path.includes("..") || path.startsWith("/")) {
      return new Response(JSON.stringify({ error: "Invalid path" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

    // Path 1: authenticated staff/admin → any file.
    const staff = await isStaffCaller(req, admin);

    // Path 2: anonymous → must prove ownership via invoice+plate.
    if (!staff) {
      const invoiceRaw = String(body?.invoice_number ?? "").trim();
      const plateRaw = String(body?.license_plate ?? "").trim();
      if (!invoiceRaw || !plateRaw) return unauthorized();
      const invoice = normalizeInvoice(invoiceRaw);
      const plateNorm = normalizePlate(plateRaw);

      const { data: rows } = await admin
        .from("claims")
        .select("id, invoice_number, license_plate")
        .is("deleted_at", null)
        .ilike("invoice_number", invoice)
        .limit(20);
      const claim = (rows ?? []).find(
        (c: any) => normalizePlate(c.license_plate) === plateNorm,
      );
      if (!claim) return unauthorized();

      const ok = await pathBelongsToClaim(admin, path, claim);
      if (!ok) return unauthorized();
    }

    const { data, error } = await admin.storage
      .from(BUCKET)
      .createSignedUrl(path, SIGN_TTL_SECONDS);

    if (error || !data?.signedUrl) {
      return new Response(JSON.stringify({ error: error?.message ?? "Sign failed" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(
      JSON.stringify({ url: data.signedUrl, path, expires_in: SIGN_TTL_SECONDS }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("sign-attachment error", e);
    return new Response(JSON.stringify({ error: "Serverfout" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
