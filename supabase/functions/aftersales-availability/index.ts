import { adminClient, getValidAccessToken, freeBusy } from "../_shared/google-calendar.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type WorkingHours = Record<string, { enabled: boolean; start: string; end: string }>;

function parseHM(s: string): [number, number] {
  const [h, m] = s.split(":").map((n) => parseInt(n, 10));
  return [h || 0, m || 0];
}

// Build slot start times (UTC ISO) for one day in given tz, using offset minutes.
function buildDaySlots(dateYMD: string, wh: { start: string; end: string }, slotMin: number, bufferMin: number, tzOffsetMin: number): { start: Date; end: Date }[] {
  const [sh, sm] = parseHM(wh.start);
  const [eh, em] = parseHM(wh.end);
  // local time -> UTC = subtract offset
  const dayStartUTC = new Date(`${dateYMD}T00:00:00Z`).getTime() - tzOffsetMin * 60_000;
  const startMs = dayStartUTC + (sh * 60 + sm) * 60_000;
  const endMs = dayStartUTC + (eh * 60 + em) * 60_000;
  const out: { start: Date; end: Date }[] = [];
  const step = (slotMin + bufferMin) * 60_000;
  for (let t = startMs; t + slotMin * 60_000 <= endMs; t += step) {
    out.push({ start: new Date(t), end: new Date(t + slotMin * 60_000) });
  }
  return out;
}

// Get tz offset in minutes for a given UTC date in tz like "Europe/Amsterdam"
function tzOffsetMinutes(tz: string, atUTC: Date): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hour12: false,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
  const parts = dtf.formatToParts(atUTC).reduce<Record<string, string>>((acc, p) => {
    if (p.type !== "literal") acc[p.type] = p.value;
    return acc;
  }, {});
  const asUTC = Date.UTC(
    parseInt(parts.year), parseInt(parts.month) - 1, parseInt(parts.day),
    parseInt(parts.hour), parseInt(parts.minute), parseInt(parts.second),
  );
  return Math.round((asUTC - atUTC.getTime()) / 60000);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const body = await req.json().catch(() => ({}));
    const token = String(body?.token ?? "").trim();
    const employee_id = body?.employee_id ? String(body.employee_id) : null;

    if (!token) {
      return new Response(JSON.stringify({ error: "token required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = adminClient();
    const { data: inv } = await supabase
      .from("aftersales_invitations")
      .select("id, claim_id, expires_at, used_at")
      .eq("token", token)
      .maybeSingle();
    if (!inv) {
      return new Response(JSON.stringify({ error: "Ongeldige uitnodiging" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (inv.used_at) {
      return new Response(JSON.stringify({ error: "Deze uitnodiging is al gebruikt" }), {
        status: 410, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (new Date(inv.expires_at).getTime() < Date.now()) {
      return new Response(JSON.stringify({ error: "Uitnodiging verlopen" }), {
        status: 410, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const [{ data: settings }, { data: tokensRows }, { data: employees }, { data: claim }] = await Promise.all([
      supabase.from("aftersales_settings").select("*").eq("id", 1).maybeSingle(),
      supabase.from("employee_google_tokens").select("employee_id, google_email"),
      supabase.from("employees").select("id, name, email, is_active").eq("is_active", true),
      supabase.from("claims").select("id, first_name, last_name, brand, model, license_plate, invoice_number").eq("id", inv.claim_id).maybeSingle(),
    ]);

    const linkedIds = new Set((tokensRows ?? []).map((t: any) => t.employee_id));
    const linkedEmployees = (employees ?? []).filter((e: any) => linkedIds.has(e.id));

    const s = settings ?? {
      working_hours: {
        "0": { enabled: false, start: "09:00", end: "17:00" },
        "1": { enabled: true, start: "09:00", end: "17:00" },
        "2": { enabled: true, start: "09:00", end: "17:00" },
        "3": { enabled: true, start: "09:00", end: "17:00" },
        "4": { enabled: true, start: "09:00", end: "17:00" },
        "5": { enabled: true, start: "09:00", end: "17:00" },
        "6": { enabled: false, start: "09:00", end: "13:00" },
      } as WorkingHours,
      slot_duration_minutes: 30, buffer_minutes: 0, min_lead_hours: 24, max_lead_days: 30,
      timezone: "Europe/Amsterdam",
      location_name: "VOORBEELD Aftersales", location_address: "Voorbeeldstraat 1, 1234 AB Voorbeeldstad",
    };
    const wh = s.working_hours as WorkingHours;
    const tz = s.timezone || "Europe/Amsterdam";

    const minStart = new Date(Date.now() + s.min_lead_hours * 3600_000);
    const maxEnd = new Date(Date.now() + s.max_lead_days * 86400_000);

    // Choose which employees to include
    const candidates = employee_id
      ? linkedEmployees.filter((e: any) => e.id === employee_id)
      : linkedEmployees;

    const result = {
      claim: claim
        ? {
            invoice_number: claim.invoice_number,
            first_name: claim.first_name,
            last_name: claim.last_name,
            brand: claim.brand,
            model: claim.model,
            license_plate: claim.license_plate,
          }
        : null,
      settings: {
        slot_duration_minutes: s.slot_duration_minutes,
        timezone: tz,
        location_name: s.location_name,
        location_address: s.location_address,
      },
      employees: linkedEmployees.map((e: any) => ({ id: e.id, name: e.name })),
      availability: [] as { employee_id: string; employee_name: string; days: { date: string; slots: { start: string; end: string }[] }[] }[],
    };

    for (const emp of candidates) {
      try {
        const tok = await getValidAccessToken(emp.id);
        const busy = await freeBusy(tok.access_token, tok.calendar_id || "primary", minStart.toISOString(), maxEnd.toISOString(), tz);

        // Build days
        const days: { date: string; slots: { start: string; end: string }[] }[] = [];
        const cur = new Date(minStart);
        cur.setUTCHours(0, 0, 0, 0);
        const last = new Date(maxEnd);
        while (cur.getTime() <= last.getTime()) {
          const offset = tzOffsetMinutes(tz, cur);
          // Determine local weekday
          const localMs = cur.getTime() + offset * 60_000;
          const local = new Date(localMs);
          const ymd = `${local.getUTCFullYear()}-${String(local.getUTCMonth() + 1).padStart(2, "0")}-${String(local.getUTCDate()).padStart(2, "0")}`;
          const wd = String(local.getUTCDay());
          const cfg = wh[wd];
          if (cfg?.enabled) {
            const slots = buildDaySlots(ymd, cfg, s.slot_duration_minutes, s.buffer_minutes, offset);
            const free = slots.filter((slot) => {
              if (slot.start.getTime() < minStart.getTime()) return false;
              if (slot.end.getTime() > maxEnd.getTime()) return false;
              return !busy.some((b) => slot.start < new Date(b.end) && slot.end > new Date(b.start));
            });
            if (free.length > 0) {
              days.push({
                date: ymd,
                slots: free.map((sl) => ({ start: sl.start.toISOString(), end: sl.end.toISOString() })),
              });
            }
          }
          cur.setUTCDate(cur.getUTCDate() + 1);
        }
        result.availability.push({ employee_id: emp.id, employee_name: emp.name, days });
      } catch (e) {
        console.error("availability error for", emp.name, (e as Error).message);
      }
    }

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("aftersales-availability err", e);
    return new Response(JSON.stringify({ error: "Interne fout" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
