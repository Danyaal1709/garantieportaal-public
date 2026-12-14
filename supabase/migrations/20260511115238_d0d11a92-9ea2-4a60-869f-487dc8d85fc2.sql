
ALTER TABLE public.claims
  ADD COLUMN IF NOT EXISTS sale_document_url text,
  ADD COLUMN IF NOT EXISTS sale_document_name text,
  ADD COLUMN IF NOT EXISTS sale_document_uploaded_at timestamptz,
  ADD COLUMN IF NOT EXISTS sale_document_uploaded_by text,
  ADD COLUMN IF NOT EXISTS ai_draft_response text,
  ADD COLUMN IF NOT EXISTS ai_assessment jsonb,
  ADD COLUMN IF NOT EXISTS ai_generated_at timestamptz;
