import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const PUBLIC_URL_RE = /\/storage\/v1\/object\/(?:public|sign)\/claim-attachments\/(.+?)(?:\?|$)/;

/**
 * Extracts the bucket-relative path from either:
 *  - a legacy public URL (`.../storage/v1/object/public/claim-attachments/<path>`)
 *  - a signed URL (`.../storage/v1/object/sign/claim-attachments/<path>?token=...`)
 *  - or a bare path (already correct)
 */
export function attachmentPath(urlOrPath: string | null | undefined): string | null {
  if (!urlOrPath) return null;
  const v = urlOrPath.trim();
  if (!v) return null;
  if (!v.startsWith("http")) return v.replace(/^\/+/, "");
  const m = v.match(PUBLIC_URL_RE);
  return m ? decodeURIComponent(m[1]) : null;
}

/** Anonymous customers must prove ownership of the file by passing their claim creds. */
export type AttachmentCreds = { invoiceNumber: string; licensePlate: string };

// Cache key includes creds so customer + admin views don't collide.
const cache = new Map<string, { url: string; ts: number }>();
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 min (signed URLs now live 1h server-side)

function cacheKey(path: string, creds?: AttachmentCreds): string {
  if (!creds) return `staff::${path}`;
  return `cust::${creds.invoiceNumber}::${creds.licensePlate}::${path}`;
}

/**
 * Returns a temporary signed URL for the given path or legacy URL.
 * Pass `creds` for anonymous customer flows (chat, status page); omit when the
 * caller is an authenticated staff user (admin portal).
 */
export async function signAttachmentUrl(
  urlOrPath: string,
  creds?: AttachmentCreds,
): Promise<string | null> {
  const path = attachmentPath(urlOrPath);
  if (!path) return null;

  const key = cacheKey(path, creds);
  const cached = cache.get(key);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) return cached.url;

  const { data, error } = await supabase.functions.invoke("sign-attachment", {
    body: creds
      ? { path, invoice_number: creds.invoiceNumber, license_plate: creds.licensePlate }
      : { path },
  });
  if (error) return null;
  const url = (data as { url?: string } | null)?.url;
  if (!url) return null;
  cache.set(key, { url, ts: Date.now() });
  return url;
}

/** React hook: resolves a path/URL to a signed URL for display. */
export function useSignedAttachmentUrl(
  urlOrPath: string | null | undefined,
  creds?: AttachmentCreds,
): string | null {
  const [signed, setSigned] = useState<string | null>(null);
  const credKey = creds ? `${creds.invoiceNumber}|${creds.licensePlate}` : "";
  useEffect(() => {
    let active = true;
    if (!urlOrPath) { setSigned(null); return; }
    signAttachmentUrl(urlOrPath, creds).then((u) => { if (active) setSigned(u); });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlOrPath, credKey]);
  return signed;
}
