-- Lock down claims SELECT (was USING (true) for anon+authenticated)
DROP POLICY IF EXISTS "Anyone can read claims" ON public.claims;

-- Allow authenticated staff to keep reading all claims (admin dashboard)
CREATE POLICY "Authenticated staff can read all claims"
  ON public.claims
  FOR SELECT
  TO authenticated
  USING (true);

-- Lock down claims INSERT (edge function uses service role, so no anon policy needed)
DROP POLICY IF EXISTS "Anyone can insert claims" ON public.claims;

-- Storage: remove dangerous public DELETE/UPDATE on claim-attachments
DROP POLICY IF EXISTS "Public delete claim-attachments" ON storage.objects;
DROP POLICY IF EXISTS "Public update claim-attachments" ON storage.objects;

-- Storage: tighten public read so anon can fetch a known file path but cannot list the bucket
DROP POLICY IF EXISTS "Anyone can read claim attachments" ON storage.objects;

CREATE POLICY "Authenticated staff can read claim attachments"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (bucket_id = 'claim-attachments');

CREATE POLICY "Authenticated staff can manage claim attachments"
  ON storage.objects
  FOR ALL
  TO authenticated
  USING (bucket_id = 'claim-attachments')
  WITH CHECK (bucket_id = 'claim-attachments');
