// Converts a local date+time string in Europe/Amsterdam ("YYYY-MM-DD", "HH:MM")
// to a correct UTC Date instant, accounting for DST. Deno Deploy's runtime
// timezone is UTC, so `new Date(yy, mo-1, dd, hh, mm)` would interpret values
// as UTC and silently produce an instant that is 1-2 hours off from the
// customer-facing time. Use this helper everywhere appointments are booked.
export function amsterdamLocalToUTC(dateYmd: string, timeHm: string): Date {
  const [yy, mo, dd] = dateYmd.split("-").map((n) => parseInt(n, 10));
  const [hh, mm] = timeHm.split(":").map((n) => parseInt(n, 10));
  // Treat the input as if it were UTC, then compute the offset between that
  // instant rendered in Europe/Amsterdam vs. UTC, and subtract.
  const utcGuess = Date.UTC(yy, mo - 1, dd, hh, mm, 0, 0);
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Amsterdam",
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts = fmt.formatToParts(new Date(utcGuess));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  // Some runtimes return hour "24" for midnight; normalise.
  const h = get("hour") === 24 ? 0 : get("hour");
  const localAsUtc = Date.UTC(get("year"), get("month") - 1, get("day"), h, get("minute"), get("second"));
  const offsetMs = localAsUtc - utcGuess; // how many ms ahead Amsterdam is of UTC at that instant
  return new Date(utcGuess - offsetMs);
}
