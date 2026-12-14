-- L-4: allow service role to UPDATE on suppressed_emails (needed for upsert on repeat bounces)
CREATE POLICY "Service role can update suppressed emails"
  ON public.suppressed_emails FOR UPDATE
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- I-4: speed up the per-email 24h spam-check
CREATE INDEX IF NOT EXISTS idx_claims_customer_email_created
  ON public.claims (customer_email, created_at DESC);