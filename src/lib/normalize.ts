/**
 * Shared text-normalization helpers used by both the claim form and lookup flow.
 * Keeping the rules in one place guarantees that what a customer types matches
 * what the edge function compares against.
 */

export function normalizePlate(v: string | null | undefined): string {
  return (v ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function normalizeInvoice(v: string | null | undefined): string {
  return (v ?? "").trim().toUpperCase();
}

export function isValidEmail(v: string | null | undefined): boolean {
  if (!v) return false;
  // intentionally pragmatic — not a full RFC 5322 parser
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}
