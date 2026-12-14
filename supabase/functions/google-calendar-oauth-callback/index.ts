import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GOOGLE_CLIENT_ID = Deno.env.get("GOOGLE_CLIENT_ID")!;
const GOOGLE_CLIENT_SECRET = Deno.env.get("GOOGLE_CLIENT_SECRET")!;
const PROJECT_ID = Deno.env.get("SUPABASE_PROJECT_ID") ?? new URL(SUPABASE_URL).hostname.split(".")[0];
const REDIRECT_URI = `https://${PROJECT_ID}.supabase.co/functions/v1/google-calendar-oauth-callback`;
const DEFAULT_APP_RESULT_URL = "https://example.com/admin/google-calendar-result";

function redirectResult(
  returnTo: string | undefined,
  status: "connected" | "cancelled" | "error",
  params: Record<string, string> = {},
) {
  const target = new URL(returnTo || DEFAULT_APP_RESULT_URL);
  target.searchParams.set("google_calendar", status);
  for (const [key, value] of Object.entries(params)) {
    if (value) target.searchParams.set(key, value);
  }
  return new Response(null, {
    status: 303,
    headers: { Location: target.toString() },
  });
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const stateRaw = url.searchParams.get("state");
  const errorParam = url.searchParams.get("error");

  let returnTo: string | undefined;
  let employee_id: string | undefined;
  // Verify the HMAC-signed state issued by google-calendar-oauth-start. If the
  // signature is invalid or missing, the request is treated as forged and we
  // refuse to write tokens for the (attacker-controlled) employee_id.
  try {
    if (stateRaw && stateRaw.includes(".")) {
      const [payloadB64, sigB64] = stateRaw.split(".");
      const keyData = new TextEncoder().encode(SUPABASE_SERVICE_ROLE_KEY);
      const sigKey = await crypto.subtle.importKey(
        "raw", keyData, { name: "HMAC", hash: "SHA-256" }, false, ["verify"],
      );
      const sigBytes = Uint8Array.from(atob(sigB64), (c) => c.charCodeAt(0));
      const ok = await crypto.subtle.verify(
        "HMAC", sigKey, sigBytes, new TextEncoder().encode(payloadB64),
      );
      if (ok) {
        const s = JSON.parse(atob(payloadB64));
        // Expire after 30 minutes — OAuth round-trips should be fast.
        const ageSec = Math.floor(Date.now() / 1000) - (s.iat ?? 0);
        if (ageSec >= 0 && ageSec < 1800) {
          employee_id = s.employee_id;
          returnTo = s.return_to;
        }
      }
    }
  } catch { /* ignore — treated as invalid state below */ }

  if (errorParam) {
    return redirectResult(returnTo, "cancelled", { message: errorParam });
  }

  if (!code || !employee_id) {
    return redirectResult(returnTo, "error", { message: "Ongeldig verzoek: geen code of state ontvangen." });
  }

  try {
    // Exchange code for tokens
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        redirect_uri: REDIRECT_URI,
        grant_type: "authorization_code",
      }),
    });
    const tokens = await tokenRes.json();
    if (!tokenRes.ok) {
      console.error("google oauth token exchange failed", { status: tokenRes.status, body: tokens });
      return redirectResult(returnTo, "error", { message: "Token exchange mislukt. Probeer opnieuw te koppelen." });
    }

    const { access_token, refresh_token, expires_in, scope } = tokens as { access_token: string; refresh_token?: string; expires_in: number; scope: string };

    // Fetch user email
    const uiRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", { headers: { Authorization: `Bearer ${access_token}` } });
    const ui = await uiRes.json() as { email?: string };
    const google_email = ui.email ?? "";

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Preserve existing refresh token if Google omits it on re-consent
    let refresh = refresh_token;
    if (!refresh) {
      const { data: existing } = await supabase.from("employee_google_tokens").select("refresh_token").eq("employee_id", employee_id).maybeSingle();
      refresh = existing?.refresh_token;
    }
    if (!refresh) {
      return redirectResult(returnTo, "error", { message: "Geen refresh token ontvangen. Probeer opnieuw te koppelen en sta toegang volledig toe." });
    }

    const expiry_at = new Date(Date.now() + (expires_in - 60) * 1000).toISOString();

    // Upsert by employee_id
    const { data: existing } = await supabase.from("employee_google_tokens").select("id").eq("employee_id", employee_id).maybeSingle();
    if (existing) {
      await supabase.from("employee_google_tokens").update({
        google_email, access_token, refresh_token: refresh, expiry_at, scopes: scope, updated_at: new Date().toISOString(),
      }).eq("id", existing.id);
    } else {
      await supabase.from("employee_google_tokens").insert({
        employee_id, google_email, access_token, refresh_token: refresh, expiry_at, scopes: scope,
      });
    }

    return redirectResult(returnTo, "connected", { email: google_email });
  } catch (e) {
    console.error("google-calendar-oauth-callback error", e);
    return redirectResult(returnTo, "error", { message: "Onverwachte fout. Probeer opnieuw te koppelen." });
  }
});
