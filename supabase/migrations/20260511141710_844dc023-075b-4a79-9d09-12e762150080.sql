CREATE TABLE public.ai_skills (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  instructions TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.ai_skills ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff read ai skills" ON public.ai_skills FOR SELECT TO authenticated USING (true);
CREATE POLICY "Staff insert ai skills" ON public.ai_skills FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Staff update ai skills" ON public.ai_skills FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Staff delete ai skills" ON public.ai_skills FOR DELETE TO authenticated USING (true);

CREATE TRIGGER ai_skills_set_updated_at
  BEFORE UPDATE ON public.ai_skills
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE INDEX idx_ai_skills_enabled ON public.ai_skills(enabled) WHERE enabled = true;