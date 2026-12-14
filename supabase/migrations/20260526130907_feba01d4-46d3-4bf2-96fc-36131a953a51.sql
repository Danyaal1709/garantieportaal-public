
-- ============ Fase 1.2 — Lock down RLS on PII tables ============

-- chat_appointments: contains customer_email, employee_email
DROP POLICY IF EXISTS "Public read appointments" ON public.chat_appointments;

-- aftersales_appointments: contains customer_email, employee_email
DROP POLICY IF EXISTS "Public read aftersales appointments" ON public.aftersales_appointments;

-- employee_availability: no public need
DROP POLICY IF EXISTS "Public read availability" ON public.employee_availability;

-- spam_rules: no public need
DROP POLICY IF EXISTS "Public read spam rules" ON public.spam_rules;

-- ============ employee_google_tokens: revoke access to secrets columns ============
-- Drop the misleading "no secrets" policy and replace with column-scoped grants
DROP POLICY IF EXISTS "Staff read google tokens (no secrets)" ON public.employee_google_tokens;

REVOKE SELECT ON public.employee_google_tokens FROM authenticated;
GRANT SELECT (id, employee_id, google_email, calendar_id, expiry_at, scopes, created_at, updated_at)
  ON public.employee_google_tokens TO authenticated;

-- Need an RLS policy to allow the column-grant SELECT to actually execute
CREATE POLICY "Staff read google tokens metadata"
  ON public.employee_google_tokens
  FOR SELECT
  TO authenticated
  USING (true);

-- ============ Fase 1.1 — Rate limiting for lookup-claim ============
CREATE TABLE IF NOT EXISTS public.lookup_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ip_address text NOT NULL,
  success boolean NOT NULL DEFAULT false,
  attempted_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS lookup_attempts_ip_time_idx
  ON public.lookup_attempts (ip_address, attempted_at DESC);

ALTER TABLE public.lookup_attempts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role manage lookup attempts"
  ON public.lookup_attempts
  FOR ALL
  TO public
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Staff read lookup attempts"
  ON public.lookup_attempts
  FOR SELECT
  TO authenticated
  USING (true);

-- Auto-cleanup old attempts (older than 7 days) — function called by edge function
CREATE OR REPLACE FUNCTION public.cleanup_old_lookup_attempts()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  DELETE FROM public.lookup_attempts WHERE attempted_at < now() - interval '7 days';
$$;
