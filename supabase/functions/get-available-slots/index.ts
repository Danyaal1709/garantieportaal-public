import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const MIN_HOURS_AHEAD = 3;
const DAYS_AHEAD = 3; // vandaag + 2 dagen daarna

function normalizePlate(v: string): string {
  return (v ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}
function normalizeInvoice(v: string): string {
  return (v ?? "").trim().toUpperCase();
}

function ymd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const invoice = normalizeInvoice(body?.invoice_number ?? "");
    const plate = normalizePlate(body?.license_plate ?? "");

    if (!invoice || !plate) {
      return new Response(JSON.stringify({ error: "Ongeldige aanvraag" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Match claim
    const { data: claims } = await supabase
      .from("claims")
      .select("id, invoice_number, license_plate, assigned_to")
      .is("deleted_at", null)
      .ilike("invoice_number", invoice)
      .limit(20);

    const claim = (claims ?? []).find((c) => normalizePlate(c.license_plate) === plate);
    if (!claim) {
      return new Response(JSON.stringify({ error: "Claim niet gevonden" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Bepaal behandelaar
    let employee: { id: string; name: string; email: string } | null = null;
    if (claim.assigned_to) {
      const { data: empRows } = await supabase
        .from("employees")
        .select("id, name, email, assignment_order, created_at")
        .eq("name", claim.assigned_to)
        .eq("is_active", true)
        .order("assignment_order", { ascending: true, nullsFirst: false })
        .order("created_at", { ascending: true })
        .limit(2);
      if ((empRows?.length ?? 0) > 1) {
        console.warn("get-available-slots: ambiguous employee name", { name: claim.assigned_to });
      }
      const emp = empRows?.[0];
      if (emp) employee = emp as any;
    }

    // Bestaande afspraken
    const { data: existing } = await supabase
      .from("chat_appointments")
      .select("id, appointment_date, appointment_time, appointment_at, status, is_invited")
      .eq("claim_id", claim.id)
      .neq("status", "cancelled")
      .order("appointment_at", { ascending: true });

    const bookedCount = (existing ?? []).filter((appointment: any) => !appointment.is_invited).length;

    if (!employee) {
      return new Response(
        JSON.stringify({
          assigned: false,
          booked_count: bookedCount,
          max_appointments: 3,
          existing: existing ?? [],
          days: [],
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Beschikbaarheid behandelaar
    const { data: avail } = await supabase
      .from("employee_availability")
      .select("weekday, slots")
      .eq("employee_id", employee.id);

    const availMap = new Map<number, string[]>();
    for (const a of avail ?? []) {
      availMap.set((a as any).weekday, (a as any).slots ?? []);
    }

    // Andere geboekte slots door deze behandelaar (voor blokkeren)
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
    const bookedKeys = new Set(
      (empBooked ?? []).map((b: any) => `${b.appointment_date}_${b.appointment_time}`),
    );

    // Genereer dagen
    const minTime = new Date(now.getTime() + MIN_HOURS_AHEAD * 60 * 60 * 1000);
    const days: { date: string; weekday: number; label: string; slots: string[] }[] = [];
    for (let i = 0; i < DAYS_AHEAD; i++) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() + i);
      const wd = d.getDay();
      const slotsForDay = availMap.get(wd) ?? [];
      const filtered: string[] = [];
      for (const s of slotsForDay) {
        const [hh, mm] = s.split(":").map((n) => parseInt(n, 10));
        if (isNaN(hh) || isNaN(mm)) continue;
        const slotDate = new Date(d);
        slotDate.setHours(hh, mm, 0, 0);
        if (slotDate < minTime) continue;
        if (bookedKeys.has(`${ymd(d)}_${s}`)) continue;
        filtered.push(s);
      }
      const label = d.toLocaleDateString("nl-NL", {
        weekday: "long",
        day: "numeric",
        month: "long",
      });
      days.push({ date: ymd(d), weekday: wd, label, slots: filtered });
    }

    return new Response(
      JSON.stringify({
        assigned: true,
        employee_name: employee.name,
        booked_count: bookedCount,
        max_appointments: 3,
        existing: existing ?? [],
        days,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("get-available-slots error", e);
    return new Response(JSON.stringify({ error: "Serverfout" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
