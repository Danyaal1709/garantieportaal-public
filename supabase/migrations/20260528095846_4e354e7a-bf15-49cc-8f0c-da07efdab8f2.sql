ALTER TABLE public.lookup_attempts
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'lookup';

CREATE INDEX IF NOT EXISTS idx_lookup_attempts_ip_source_time
  ON public.lookup_attempts (ip_address, source, attempted_at DESC);