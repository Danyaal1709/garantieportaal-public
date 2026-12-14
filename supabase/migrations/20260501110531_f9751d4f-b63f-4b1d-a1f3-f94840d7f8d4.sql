-- Auto-assignment configuratie
ALTER TABLE public.employees
  ADD COLUMN IF NOT EXISTS assignment_order integer,
  ADD COLUMN IF NOT EXISTS max_active_claims integer NOT NULL DEFAULT 5;

CREATE INDEX IF NOT EXISTS idx_employees_assignment_order ON public.employees(assignment_order) WHERE assignment_order IS NOT NULL;

-- Setting voor auto-assign drempel (uren)
INSERT INTO public.settings (key, value, description)
VALUES ('auto_assign_after_hours', '24'::jsonb, 'Aantal uur voordat een onbehandelde claim automatisch wordt toegewezen')
ON CONFLICT (key) DO NOTHING;

-- Initiële rangschikking: Medewerker Twee (1), Medewerker Drie (2), Medewerker Een (3)
UPDATE public.employees SET assignment_order = 1 WHERE lower(name) LIKE 'medewerker twee%';
UPDATE public.employees SET assignment_order = 2 WHERE lower(name) LIKE 'medewerker drie%';
UPDATE public.employees SET assignment_order = 3 WHERE lower(name) LIKE 'medewerker een%';