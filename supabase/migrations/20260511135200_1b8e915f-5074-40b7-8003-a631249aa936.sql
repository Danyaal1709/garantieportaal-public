
CREATE TABLE public.ai_response_examples (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_id uuid NOT NULL,
  ai_draft text NOT NULL,
  final_text text NOT NULL,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_ai_response_examples_created_at ON public.ai_response_examples (created_at DESC);

ALTER TABLE public.ai_response_examples ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff read ai response examples"
  ON public.ai_response_examples FOR SELECT
  TO authenticated USING (true);

CREATE POLICY "Staff insert ai response examples"
  ON public.ai_response_examples FOR INSERT
  TO authenticated WITH CHECK (true);
