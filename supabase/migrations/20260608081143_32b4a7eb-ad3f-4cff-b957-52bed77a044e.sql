CREATE TABLE public.claim_legal_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_id uuid NOT NULL REFERENCES public.claims(id) ON DELETE CASCADE,
  file_path text NOT NULL,
  file_name text NOT NULL,
  file_size bigint,
  mime_type text,
  label text,
  note text,
  uploaded_by text,
  uploaded_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_claim_legal_documents_claim_id ON public.claim_legal_documents(claim_id, uploaded_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.claim_legal_documents TO authenticated;
GRANT ALL ON public.claim_legal_documents TO service_role;
ALTER TABLE public.claim_legal_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read legal docs" ON public.claim_legal_documents FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Staff insert legal docs" ON public.claim_legal_documents FOR INSERT TO authenticated WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "Staff update legal docs" ON public.claim_legal_documents FOR UPDATE TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "Staff delete legal docs" ON public.claim_legal_documents FOR DELETE TO authenticated USING (public.is_staff(auth.uid()));