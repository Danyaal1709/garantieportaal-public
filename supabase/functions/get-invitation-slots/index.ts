import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const MIN_HOURS_AHEAD = 3;
const DAYS_AHEAD = 3;

function ymd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const body = await req.json().catch(() => ({}));
    const token = String(body?.token ?? "").trim();
    if (!token) {
      return new Response(JSON.stringify({ error: "Uitnodiging vereist" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: inv } = await supabase
      .from("chat_invitations")
      .select("id, claim_id, expires_at, used_at")
      .eq("token", token)
      .maybeSingle();

    if (!inv || inv.used_at || new Date(inv.expires_at).getTime() < Date.now()) {
      return new Response(JSON.stringify({ error: "Uitnodiging ongeldig, verlopen of al gebruikt" }), {
        status: 410,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: claim } = await supabase
      .from("claims")
      .select("id, invoice_number, license_plate, first_name, last_name, assigned_to")
      .eq("id", inv.claim_id)
      .is("deleted_at", null)
      .maybeSingle();

    if (!claim) {
      return new Response(JSON.stringify({ error: "Claim niet gevonden" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!claim.assigned_to) {
      return new Response(JSON.stringify({ assigned: false, claim, days: [] }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: employee } = await supabase
      .from("employees")
      .select("id, name, email")
      .eq("name", claim.assigned_to)
      .eq("is_active", true)
      .maybeSingle();

    if (!employee) {
      return new Response(JSON.stringify({ assigned: false, claim, days: [] }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: avail } = await supabase
      .from("employee_availability")
      .select("weekday, slots")
      .eq("employee_id", employee.id);

    const availMap = new Map<number, string[]>();
    for (const row of avail ?? []) availMap.set((row as any).weekday, (row as any).slots ?? []);

    const now = new Date();
    const horizon = new Date();
    horizon.setDate(horizon.getDate() + DAYS_AHEAD);
    const { data: empBooked } = await supabase
      .from("chat_appointments")
      .select("appointment_date, appointment_time")
      .eq("employee_id", employee.id)
      .neq("status", "cancelled")
      .gte("appointment_at", now.toISOString())
      .lte("appointment_at", horizon.toISOString());

    const bookedKeys = new Set((empBooked ?? []).map((b: any) => `${b.appointment_date}_${b.appointment_time}`));
    const minTime = new Date(now.getTime() + MIN_HOURS_AHEAD * 60 * 60 * 1000);
    const days: { date: string; weekday: number; label: string; slots: string[] }[] = [];

    for (let i = 0; i < DAYS_AHEAD; i++) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() + i);
      const wd = d.getDay();
      const filtered: string[] = [];
      for (const s of availMap.get(wd) ?? []) {
        const [hh, mm] = s.split(":").map((n) => parseInt(n, 10));
        if (isNaN(hh) || isNaN(mm)) continue;
        const slotDate = new Date(d);
        slotDate.setHours(hh, mm, 0, 0);
        if (slotDate < minTime) continue;
        if (bookedKeys.has(`${ymd(d)}_${s}`)) continue;
        filtered.push(s);
      }
      days.push({
        date: ymd(d),
        weekday: wd,
        label: d.toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" }),
        slots: filtered,
      });
    }

    return new Response(JSON.stringify({ assigned: true, claim, employee_name: employee.name, days }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("get-invitation-slots error", e);
    return new Response(JSON.stringify({ error: "Serverfout" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});