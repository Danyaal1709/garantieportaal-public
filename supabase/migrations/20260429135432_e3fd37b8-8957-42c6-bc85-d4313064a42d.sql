ALTER TABLE public.claims
  ADD COLUMN IF NOT EXISTS customer_response_requested_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS customer_response_submitted_at timestamptz NULL;