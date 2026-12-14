
ALTER TABLE public.claims
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'portal';

DROP POLICY IF EXISTS "Staff insert claims" ON public.claims;
CREATE POLICY "Staff insert claims"
  ON public.claims
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_staff(auth.uid()));
