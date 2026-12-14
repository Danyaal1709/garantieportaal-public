import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const GOOGLE_CLIENT_ID = Deno.env.get("GOOGLE_CLIENT_ID")!;
const PROJECT_ID = Deno.env.get("SUPABASE_PROJECT_ID") ?? new URL(SUPABASE_URL).hostname.split(".")[0];

const REDIRECT_URI = `https://${PROJECT_ID}.supabase.co/functions/v1/google-calendar-oauth-callback`;
// Minimale scopes: app kan alleen eigen aangemaakte events beheren,
// en alleen busy/free zien (geen titels of details van andere afspraken).
const SCOPES = [
  "https://www.googleapis.com/auth/calendar.events.owned",
  "https://www.googleapis.com/auth/calendar.freebusy",
  "https://www.googleapis.com/auth/userinfo.email",
  "openid",
].join(" ");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { global: { headers: { Authorization: authHeader } } });
    const { data: userData, error: cErr } = await supabase.auth.getUser();
    if (cErr || !userData?.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }


    const { employee_id, return_to, login_hint } = await req.json();
    if (!employee_id || typeof employee_id !== "string") {
      return new Response(JSON.stringify({ error: "employee_id required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Build a signed state token so the callback can verify it was issued by us.
    // Prevents CSRF where an attacker tricks an admin to complete an OAuth flow
    // whose state was crafted to write tokens to a different employee_id.
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const statePayload = {
      employee_id,
      return_to: return_to || "",
      n: crypto.randomUUID(),
      iat: Math.floor(Date.now() / 1000),
    };
    const payloadJson = JSON.stringify(statePayload);
    const payloadB64 = btoa(payloadJson);
    const keyData = new TextEncoder().encode(SERVICE_KEY);
    const sigKey = await crypto.subtle.importKey(
      "raw", keyData, { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
    );
    const sigBuf = await crypto.subtle.sign("HMAC", sigKey, new TextEncoder().encode(payloadB64));
    const sigB64 = btoa(String.fromCharCode(...new Uint8Array(sigBuf)));
    const state = `${payloadB64}.${sigB64}`;

    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.searchParams.set("client_id", GOOGLE_CLIENT_ID);
    url.searchParams.set("redirect_uri", REDIRECT_URI);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", SCOPES);
    url.searchParams.set("access_type", "offline");
    url.searchParams.set("prompt", "consent select_account");
    url.searchParams.set("include_granted_scopes", "true");
    if (typeof login_hint === "string" && login_hint.includes("@")) {
      url.searchParams.set("login_hint", login_hint);
      const domain = login_hint.split("@")[1]?.trim();
      if (domain) url.searchParams.set("hd", domain);
    }
    url.searchParams.set("state", state);

    return new Response(JSON.stringify({ url: url.toString(), redirect_uri: REDIRECT_URI }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("google-calendar-oauth-start error", e);
    return new Response(JSON.stringify({ error: "Interne fout" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
