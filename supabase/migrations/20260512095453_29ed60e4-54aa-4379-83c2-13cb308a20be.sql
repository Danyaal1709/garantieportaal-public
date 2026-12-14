
CREATE TABLE IF NOT EXISTS public.chat_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_id UUID NOT NULL,
  token TEXT NOT NULL UNIQUE,
  created_by TEXT,
  recipient_email TEXT,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '14 days'),
  used_at TIMESTAMPTZ,
  used_appointment_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chat_invitations_claim_id ON public.chat_invitations(claim_id);
CREATE INDEX IF NOT EXISTS idx_chat_invitations_token ON public.chat_invitations(token);

ALTER TABLE public.chat_invitations ENABLE ROW LEVEL SECURITY;

-- No public policies: only service role (which bypasses RLS) can access.

ALTER TABLE public.chat_appointments
  ADD COLUMN IF NOT EXISTS is_invited BOOLEAN NOT NULL DEFAULT false;
