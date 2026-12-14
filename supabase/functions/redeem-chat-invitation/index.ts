import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

function getClientIp(req: Request): string {
  return (
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-real-ip") ||
    (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() ||
    "unknown"
  );
}

const MAX_ATTEMPTS_PER_IP_PER_HOUR = 20;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const ip = getClientIp(req);

  try {
    // Rate limit per IP (failed attempts only counted, success is not logged)
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count: recentFails } = await supabase
      .from("lookup_attempts")
      .select("id", { count: "exact", head: true })
      .eq("ip_address", ip)
      .eq("source", "invitation")
      .eq("success", false)
      .gte("attempted_at", oneHourAgo);

    if ((recentFails ?? 0) >= MAX_ATTEMPTS_PER_IP_PER_HOUR) {
      return new Response(JSON.stringify({ error: "Te veel pogingen, probeer later opnieuw" }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json().catch(() => ({}));
    const token = String(body?.token ?? "").trim();
    if (!token || token.length < 16 || token.length > 256) {
      await supabase.from("lookup_attempts").insert({ ip_address: ip, success: false, source: "invitation" });
      return new Response(JSON.stringify({ error: "Token vereist" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: inv } = await supabase
      .from("chat_invitations")
      .select("id, claim_id, expires_at, used_at")
      .eq("token", token)
      .maybeSingle();

    if (!inv) {
      await supabase.from("lookup_attempts").insert({ ip_address: ip, success: false, source: "invitation" });
      return new Response(JSON.stringify({ error: "Uitnodiging niet gevonden" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (inv.used_at) {
      return new Response(JSON.stringify({ error: "Deze uitnodiging is al gebruikt" }), {
        status: 410,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (new Date(inv.expires_at).getTime() < Date.now()) {
      return new Response(JSON.stringify({ error: "Uitnodiging is verlopen" }), {
        status: 410,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: claim } = await supabase
      .from("claims")
      .select("id, invoice_number, license_plate, first_name, last_name")
      .eq("id", inv.claim_id)
      .is("deleted_at", null)
      .maybeSingle();

    if (!claim) {
      return new Response(JSON.stringify({ error: "Claim niet gevonden" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(
      JSON.stringify({
        ok: true,
        invoice_number: claim.invoice_number,
        license_plate: claim.license_plate,
        first_name: claim.first_name,
        last_name: claim.last_name,
        expires_at: inv.expires_at,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("redeem-chat-invitation err", e);
    return new Response(JSON.stringify({ error: "Serverfout" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
