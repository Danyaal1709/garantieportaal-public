CREATE TABLE public.spam_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ip_address text,
  trigger_reason text NOT NULL,
  submitted_data jsonb,
  is_blocked boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX idx_spam_logs_ip_created ON public.spam_logs (ip_address, created_at DESC);
CREATE INDEX idx_spam_logs_created ON public.spam_logs (created_at DESC);

ALTER TABLE public.spam_logs ENABLE ROW LEVEL SECURITY;

-- Only authenticated staff can read
CREATE POLICY "Authenticated staff can read spam logs"
ON public.spam_logs
FOR SELECT
TO authenticated
USING (true);

-- No client INSERT/UPDATE/DELETE policies → only service role (edge function) can write