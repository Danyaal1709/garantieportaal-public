import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { requireStaff } from "../_shared/staff-auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

type Action =
  | { type: "set_password"; email: string; new_password: string }
  | { type: "send_reset"; email: string; redirect_to?: string };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Only admins may manage staff passwords / send resets.
    const auth = await requireStaff(req, { adminOnly: true });
    if (!auth.ok) {
      return new Response(JSON.stringify({ error: "Alleen beheerders mogen deze actie uitvoeren." }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
    const body = (await req.json()) as Action;

    if (!body || !body.type || !body.email) {
      return new Response(JSON.stringify({ error: "Ongeldige aanvraag" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const email = body.email.trim().toLowerCase();

    if (body.type === "set_password") {
      if (!body.new_password || body.new_password.length < 12) {
        return new Response(
          JSON.stringify({ error: "Wachtwoord moet minimaal 12 tekens zijn" }),
          {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }

      // Find user by email via listUsers (filtered)
      let foundId: string | null = null;
      let page = 1;
      while (page <= 20 && !foundId) {
        const { data, error } = await admin.auth.admin.listUsers({
          page,
          perPage: 200,
        });
        if (error) break;
        const u = data.users.find((u) => (u.email ?? "").toLowerCase() === email);
        if (u) foundId = u.id;
        if (!data.users || data.users.length < 200) break;
        page++;
      }

      if (!foundId) {
        // Optionally create the user with this password so they can log in
        const { data: created, error: createErr } =
          await admin.auth.admin.createUser({
            email,
            password: body.new_password,
            email_confirm: true,
          });
        if (createErr) {
          return new Response(
            JSON.stringify({ error: createErr.message }),
            {
              status: 400,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            },
          );
        }
        // L-2: auto-assign staff role for the new user if the email matches an active employee.
        const newId = created.user?.id;
        if (newId) {
          const { data: emp } = await admin
            .from("employees")
            .select("id")
            .ilike("email", email)
            .eq("is_active", true)
            .maybeSingle();
          if (emp) {
            await admin.from("user_roles").insert({ user_id: newId, role: "staff" });
          }
        }
        return new Response(
          JSON.stringify({ ok: true, created: true, user_id: newId }),
          {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }

      const { error: updErr } = await admin.auth.admin.updateUserById(foundId, {
        password: body.new_password,
      });
      if (updErr) {
        return new Response(JSON.stringify({ error: updErr.message }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (body.type === "send_reset") {
      // M-2: validate redirect_to against an allowlist to prevent open-redirect
      // phishing through the password-reset email.
      const appOrigin = Deno.env.get("PUBLIC_BASE_URL") ?? "https://example.com";
      const ALLOWED_ORIGIN_PREFIXES = [
        appOrigin,
        "http://localhost:",
      ];
      let safeRedirect: string | undefined = undefined;
      if (body.redirect_to) {
        const r = String(body.redirect_to);
        if (ALLOWED_ORIGIN_PREFIXES.some((p) => r.startsWith(p))) {
          safeRedirect = r;
        } else {
          return new Response(JSON.stringify({ error: "Ongeldige redirect URL" }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
      }

      const { error } = await admin.auth.resetPasswordForEmail(email, {
        redirectTo: safeRedirect,
      });
      if (error) {
        return new Response(JSON.stringify({ error: error.message }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Onbekende actie" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("admin-employee-actions error", e);
    return new Response(
      JSON.stringify({ error: "Serverfout" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
