-- Replace the wide-open INSERT policy with a path-restricted anon policy
-- and a separate staff-only policy for everything else.
DROP POLICY IF EXISTS "Anyone can upload claim-attachments" ON storage.objects;

CREATE POLICY "Anon upload claim-attachments restricted paths"
  ON storage.objects
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    bucket_id = 'claim-attachments'
    AND (
      name LIKE 'pending/%'
      OR name LIKE 'customer-responses/%'
      OR name LIKE 'chat/%'
    )
  );

CREATE POLICY "Staff upload claim-attachments any path"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'claim-attachments'
    AND public.is_staff(auth.uid())
  );