
CREATE TABLE public.claims (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  invoice_number TEXT NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  license_plate TEXT NOT NULL,
  claim_description TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'submitted',
  assigned_to TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  attachment_urls TEXT[]
);

CREATE TABLE public.claim_updates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  claim_id UUID NOT NULL REFERENCES public.claims(id) ON DELETE CASCADE,
  update_text TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  is_final BOOLEAN NOT NULL DEFAULT false,
  is_internal BOOLEAN NOT NULL DEFAULT false
);

ALTER TABLE public.claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.claim_updates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Open access - claims select" ON public.claims FOR SELECT USING (true);
CREATE POLICY "Open access - claims insert" ON public.claims FOR INSERT WITH CHECK (true);
CREATE POLICY "Open access - claims update" ON public.claims FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "Open access - claims delete" ON public.claims FOR DELETE USING (true);

CREATE POLICY "Open access - claim_updates select" ON public.claim_updates FOR SELECT USING (true);
CREATE POLICY "Open access - claim_updates insert" ON public.claim_updates FOR INSERT WITH CHECK (true);
CREATE POLICY "Open access - claim_updates update" ON public.claim_updates FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "Open access - claim_updates delete" ON public.claim_updates FOR DELETE USING (true);
