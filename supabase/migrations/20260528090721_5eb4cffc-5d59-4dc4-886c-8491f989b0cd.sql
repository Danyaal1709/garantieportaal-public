-- 1. Make bucket private
UPDATE storage.buckets SET public = false WHERE id = 'claim-attachments';

-- 2. Reset storage.objects policies for this bucket
DROP POLICY IF EXISTS "Public upload claim-attachments" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload claim-attachments" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated update claim-attachments" ON storage.objects;
DROP POLICY IF EXISTS "Staff read claim-attachments" ON storage.objects;
DROP POLICY IF EXISTS "Staff update claim-attachments" ON storage.objects;
DROP POLICY IF EXISTS "Staff delete claim-attachments" ON storage.objects;

-- Anyone (anon + auth) can INSERT into this bucket (needed for public claim form & customer responses)
CREATE POLICY "Anyone can upload claim-attachments"
  ON storage.objects
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (bucket_id = 'claim-attachments');

-- Only staff can read directly (signed URLs bypass this for the public)
CREATE POLICY "Staff read claim-attachments"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (bucket_id = 'claim-attachments' AND public.is_staff(auth.uid()));

CREATE POLICY "Staff update claim-attachments"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'claim-attachments' AND public.is_staff(auth.uid()))
  WITH CHECK (bucket_id = 'claim-attachments' AND public.is_staff(auth.uid()));

CREATE POLICY "Staff delete claim-attachments"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'claim-attachments' AND public.is_staff(auth.uid()));

-- 3. Migrate existing public URLs in DB to bare paths
-- claims.sale_document_url
UPDATE public.claims
SET sale_document_url = regexp_replace(
  sale_document_url,
  '^https?://[^/]+/storage/v1/object/public/claim-attachments/',
  ''
)
WHERE sale_document_url LIKE '%/storage/v1/object/public/claim-attachments/%';

-- claims.attachment_urls (array of urls)
UPDATE public.claims
SET attachment_urls = ARRAY(
  SELECT regexp_replace(
    u,
    '^https?://[^/]+/storage/v1/object/public/claim-attachments/',
    ''
  )
  FROM unnest(attachment_urls) AS u
)
WHERE EXISTS (
  SELECT 1 FROM unnest(attachment_urls) u
  WHERE u LIKE '%/storage/v1/object/public/claim-attachments/%'
);

-- chat_messages: [ATTACHMENT]url|name|type → [ATTACHMENT]path|name|type
UPDATE public.chat_messages
SET message = regexp_replace(
  message,
  '(\[ATTACHMENT\])https?://[^/]+/storage/v1/object/public/claim-attachments/',
  '\1'
)
WHERE message LIKE '[ATTACHMENT]http%/storage/v1/object/public/claim-attachments/%';