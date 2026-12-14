// Shared helpers for Google Calendar OAuth tokens and API calls
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

export type GoogleTokenRow = {
  id: string;
  employee_id: string;
  google_email: string;
  access_token: string;
  refresh_token: string;
  expiry_at: string;
  calendar_id: string;
  scopes: string;
};

export function adminClient() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
}

export async function refreshAccessToken(refresh_token: string) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: Deno.env.get("GOOGLE_CLIENT_ID")!,
      client_secret: Deno.env.get("GOOGLE_CLIENT_SECRET")!,
      grant_type: "refresh_token",
      refresh_token,
    }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`Google token refresh failed: ${JSON.stringify(json)}`);
  return json as { access_token: string; expires_in: number; scope?: string };
}

export async function getValidAccessToken(employee_id: string): Promise<GoogleTokenRow> {
  const supabase = adminClient();
  const { data, error } = await supabase
    .from("employee_google_tokens")
    .select("*")
    .eq("employee_id", employee_id)
    .maybeSingle();
  if (error || !data) throw new Error("Geen Google koppeling voor deze medewerker");
  const row = data as GoogleTokenRow;
  const expiresAt = new Date(row.expiry_at).getTime();
  if (expiresAt - 30_000 > Date.now()) return row;
  const refreshed = await refreshAccessToken(row.refresh_token);
  const newExpiry = new Date(Date.now() + (refreshed.expires_in - 60) * 1000).toISOString();
  await supabase
    .from("employee_google_tokens")
    .update({ access_token: refreshed.access_token, expiry_at: newExpiry, updated_at: new Date().toISOString() })
    .eq("id", row.id);
  return { ...row, access_token: refreshed.access_token, expiry_at: newExpiry };
}

export async function freeBusy(access_token: string, calendarId: string, timeMin: string, timeMax: string, timeZone: string) {
  const res = await fetch("https://www.googleapis.com/calendar/v3/freeBusy", {
    method: "POST",
    headers: { Authorization: `Bearer ${access_token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ timeMin, timeMax, timeZone, items: [{ id: calendarId }] }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`freeBusy failed: ${JSON.stringify(json)}`);
  const busy = (json.calendars?.[calendarId]?.busy ?? []) as { start: string; end: string }[];
  return busy;
}

export async function createCalendarEvent(
  access_token: string,
  calendarId: string,
  event: Record<string, unknown>,
) {
  const url = new URL(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`);
  url.searchParams.set("sendUpdates", "all");
  url.searchParams.set("conferenceDataVersion", "0");
  const res = await fetch(url.toString(), {
    method: "POST",
    headers: { Authorization: `Bearer ${access_token}`, "Content-Type": "application/json" },
    body: JSON.stringify(event),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`createEvent failed: ${JSON.stringify(json)}`);
  return json as { id: string; htmlLink: string };
}
