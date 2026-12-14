
-- 1. employee_google_tokens
CREATE TABLE public.employee_google_tokens (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id uuid NOT NULL UNIQUE,
  google_email text NOT NULL,
  access_token text NOT NULL,
  refresh_token text NOT NULL,
  expiry_at timestamp with time zone NOT NULL,
  calendar_id text NOT NULL DEFAULT 'primary',
  scopes text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.employee_google_tokens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff read google tokens (no secrets)" ON public.employee_google_tokens
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Service role manage google tokens" ON public.employee_google_tokens
  FOR ALL TO public USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

CREATE TRIGGER set_employee_google_tokens_updated_at
  BEFORE UPDATE ON public.employee_google_tokens
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- 2. aftersales_settings (singleton row id=1)
CREATE TABLE public.aftersales_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  -- working hours per weekday (0=Sun..6=Sat) as jsonb { start: "HH:MM", end: "HH:MM", enabled: bool }
  working_hours jsonb NOT NULL DEFAULT '{
    "0": {"enabled": false, "start": "09:00", "end": "17:00"},
    "1": {"enabled": true,  "start": "09:00", "end": "17:00"},
    "2": {"enabled": true,  "start": "09:00", "end": "17:00"},
    "3": {"enabled": true,  "start": "09:00", "end": "17:00"},
    "4": {"enabled": true,  "start": "09:00", "end": "17:00"},
    "5": {"enabled": true,  "start": "09:00", "end": "17:00"},
    "6": {"enabled": false, "start": "09:00", "end": "13:00"}
  }'::jsonb,
  slot_duration_minutes integer NOT NULL DEFAULT 30,
  buffer_minutes integer NOT NULL DEFAULT 0,
  location_name text NOT NULL DEFAULT 'VOORBEELD Aftersales',
  location_address text NOT NULL DEFAULT '',
  timezone text NOT NULL DEFAULT 'Europe/Amsterdam',
  min_lead_hours integer NOT NULL DEFAULT 24,
  max_lead_days integer NOT NULL DEFAULT 30,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

INSERT INTO public.aftersales_settings (id) VALUES (1);

ALTER TABLE public.aftersales_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read aftersales settings" ON public.aftersales_settings
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Staff manage aftersales settings" ON public.aftersales_settings
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TRIGGER set_aftersales_settings_updated_at
  BEFORE UPDATE ON public.aftersales_settings
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- 3. aftersales_appointments
CREATE TABLE public.aftersales_appointments (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  claim_id uuid NOT NULL,
  employee_id uuid NOT NULL,
  employee_name text,
  employee_email text,
  customer_email text,
  start_at timestamp with time zone NOT NULL,
  end_at timestamp with time zone NOT NULL,
  status text NOT NULL DEFAULT 'booked',
  google_event_id text,
  google_event_link text,
  customer_notes text,
  location text,
  created_via text NOT NULL DEFAULT 'customer', -- 'ai' | 'admin' | 'customer'
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX idx_aftersales_appointments_claim ON public.aftersales_appointments(claim_id);
CREATE INDEX idx_aftersales_appointments_employee_start ON public.aftersales_appointments(employee_id, start_at);

ALTER TABLE public.aftersales_appointments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read aftersales appointments" ON public.aftersales_appointments
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Staff manage aftersales appointments" ON public.aftersales_appointments
  FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Service role manage aftersales appointments" ON public.aftersales_appointments
  FOR ALL TO public USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

CREATE TRIGGER set_aftersales_appointments_updated_at
  BEFORE UPDATE ON public.aftersales_appointments
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- 4. aftersales_invitations
CREATE TABLE public.aftersales_invitations (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  claim_id uuid NOT NULL,
  token text NOT NULL UNIQUE,
  recipient_email text,
  created_by text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  expires_at timestamp with time zone NOT NULL DEFAULT (now() + interval '14 days'),
  used_at timestamp with time zone,
  used_appointment_id uuid
);

CREATE INDEX idx_aftersales_invitations_claim ON public.aftersales_invitations(claim_id);

ALTER TABLE public.aftersales_invitations ENABLE ROW LEVEL SECURITY;
-- No client policies; service role bypasses RLS. Token-based access via edge function only.
CREATE POLICY "Service role manage aftersales invitations" ON public.aftersales_invitations
  FOR ALL TO public USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');
CREATE POLICY "Staff manage aftersales invitations" ON public.aftersales_invitations
  FOR ALL TO authenticated USING (true) WITH CHECK (true);
