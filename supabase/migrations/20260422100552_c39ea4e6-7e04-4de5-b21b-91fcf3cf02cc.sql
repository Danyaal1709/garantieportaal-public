
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'claim-attachments',
  'claim-attachments',
  true,
  52428800,
  ARRAY['image/jpeg','image/jpg','image/png','image/webp','video/mp4','video/quicktime','video/x-msvideo']
);

CREATE POLICY "Public read claim-attachments"
ON storage.objects FOR SELECT
USING (bucket_id = 'claim-attachments');

CREATE POLICY "Public upload claim-attachments"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'claim-attachments');

CREATE POLICY "Public update claim-attachments"
ON storage.objects FOR UPDATE
USING (bucket_id = 'claim-attachments')
WITH CHECK (bucket_id = 'claim-attachments');

CREATE POLICY "Public delete claim-attachments"
ON storage.objects FOR DELETE
USING (bucket_id = 'claim-attachments');
