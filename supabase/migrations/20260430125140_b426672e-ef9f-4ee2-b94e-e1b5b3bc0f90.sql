
-- Beschikbaarheid per medewerker per weekdag
CREATE TABLE public.employee_availability (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  weekday smallint NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  slots text[] NOT NULL DEFAULT ARRAY[]::text[],
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (employee_id, weekday)
);

ALTER TABLE public.employee_availability ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read availability"
  ON public.employee_availability FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Staff manage availability"
  ON public.employee_availability FOR ALL
  TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY "Service role manage availability"
  ON public.employee_availability FOR ALL
  TO public
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE TRIGGER tg_employee_availability_updated_at
  BEFORE UPDATE ON public.employee_availability
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- Chat afspraken per claim
CREATE TABLE public.chat_appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_id uuid NOT NULL,
  employee_id uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  employee_name text,
  employee_email text,
  appointment_date date NOT NULL,
  appointment_time text NOT NULL,
  appointment_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'booked',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_chat_appointments_claim ON public.chat_appointments(claim_id);
CREATE INDEX idx_chat_appointments_employee_at ON public.chat_appointments(employee_id, appointment_at);

ALTER TABLE public.chat_appointments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read appointments"
  ON public.chat_appointments FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Staff manage appointments"
  ON public.chat_appointments FOR ALL
  TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY "Service role manage appointments"
  ON public.chat_appointments FOR ALL
  TO public
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE TRIGGER tg_chat_appointments_updated_at
  BEFORE UPDATE ON public.chat_appointments
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- Seed dummy beschikbaarheid voor actieve medewerkers (ma-vr, paar slots)
INSERT INTO public.employee_availability (employee_id, weekday, slots)
SELECT e.id, wd.weekday,
  CASE WHEN wd.weekday IN (1,2,3,4,5)
    THEN ARRAY['09:30','10:30','11:30','13:30','14:30','15:30','16:30']
    ELSE ARRAY[]::text[]
  END
FROM public.employees e
CROSS JOIN (SELECT generate_series(0,6) AS weekday) wd
WHERE e.is_active = true
ON CONFLICT (employee_id, weekday) DO NOTHING;
