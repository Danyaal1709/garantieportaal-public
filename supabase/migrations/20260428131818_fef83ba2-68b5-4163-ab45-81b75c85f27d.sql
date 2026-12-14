-- =========================================================
-- EMPLOYEES
-- =========================================================
CREATE TABLE public.employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'medewerker' CHECK (role IN ('admin','medewerker')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  receives_notifications BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff read employees" ON public.employees FOR SELECT TO authenticated USING (true);
CREATE POLICY "Staff insert employees" ON public.employees FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Staff update employees" ON public.employees FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Staff delete employees" ON public.employees FOR DELETE TO authenticated USING (true);
-- Public read voor toewijzings-dropdown is niet nodig (alleen admin gebruikt het)

INSERT INTO public.employees (name, email, role) VALUES
  ('Medewerker Drie',  'medewerker3@example.com',  'admin'),
  ('Medewerker Een', 'medewerker1@example.com', 'admin'),
  ('Medewerker Twee', 'medewerker2@example.com', 'admin');

-- =========================================================
-- SETTINGS (key/value)
-- =========================================================
CREATE TABLE public.settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  description TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read settings" ON public.settings FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Staff manage settings" ON public.settings FOR ALL TO authenticated USING (true) WITH CHECK (true);

INSERT INTO public.settings (key, value, description) VALUES
  ('text_homepage',          '"Welkom bij Garantieportaal. Dien eenvoudig uw schadeclaim in."'::jsonb, 'Homepagina intro tekst'),
  ('text_claim_form_notice', '"Vul onderstaand formulier zo volledig mogelijk in."'::jsonb,         'Melding boven claimformulier'),
  ('text_status_page',       '"Bekijk hier de actuele status van uw claim."'::jsonb,                'Tekst op statuspagina'),
  ('text_rejection',         '"Helaas hebben wij uw claim moeten afwijzen."'::jsonb,                'Standaard afwijzingstekst'),
  ('text_approval',          '"Goed nieuws — uw claim is goedgekeurd."'::jsonb,                     'Standaard goedkeuringstekst'),
  ('text_objection',         '"U kunt binnen de bezwaartermijn schriftelijk bezwaar maken."'::jsonb,'Standaard bezwaartekst'),
  ('contact_email',          '"info@example.com"'::jsonb,                                               'Contact e-mailadres'),
  ('form_enabled',           'true'::jsonb,                                                         'Claimformulier aan/uit'),
  ('form_disabled_message',  '"Het claimformulier is tijdelijk niet beschikbaar. Probeer het later opnieuw."'::jsonb, 'Melding wanneer formulier uit staat'),
  ('objection_period_days',  '30'::jsonb,                                                           'Bezwaartermijn in dagen');

-- =========================================================
-- NOTIFICATION RECIPIENTS
-- =========================================================
CREATE TABLE public.notification_recipients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_type TEXT NOT NULL CHECK (notification_type IN (
    'new_claim','claim_assigned','status_update','claim_approved','claim_rejected','ip_blocked'
  )),
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (notification_type, employee_id)
);
ALTER TABLE public.notification_recipients ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff read notif recipients" ON public.notification_recipients FOR SELECT TO authenticated USING (true);
CREATE POLICY "Staff manage notif recipients" ON public.notification_recipients FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Standaard: alle 3 admins ontvangen alle notificaties
INSERT INTO public.notification_recipients (notification_type, employee_id)
SELECT t.t, e.id
FROM (VALUES ('new_claim'),('claim_assigned'),('status_update'),('claim_approved'),('claim_rejected'),('ip_blocked')) AS t(t)
CROSS JOIN public.employees e;

-- =========================================================
-- CLAIM STATUSES
-- =========================================================
CREATE TABLE public.claim_statuses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  is_final BOOLEAN NOT NULL DEFAULT false,
  is_system BOOLEAN NOT NULL DEFAULT false,
  is_internal BOOLEAN NOT NULL DEFAULT false,
  sort_order INT NOT NULL DEFAULT 0,
  color TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.claim_statuses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read claim statuses" ON public.claim_statuses FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Staff manage claim statuses" ON public.claim_statuses FOR ALL TO authenticated USING (true) WITH CHECK (true);

INSERT INTO public.claim_statuses (slug, label, is_final, is_system, sort_order, color) VALUES
  ('submitted',  'Ingediend',     false, true, 10, 'blue'),
  ('in_review',  'In behandeling',false, true, 20, 'amber'),
  ('approved',   'Gehonoreerd',   true,  true, 30, 'green'),
  ('rejected',   'Afgewezen',     true,  true, 40, 'red');

-- =========================================================
-- SPAM RULES (single row config)
-- =========================================================
CREATE TABLE public.spam_rules (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  max_claims_per_email_per_day INT NOT NULL DEFAULT 3,
  max_attempts_per_ip_per_hour INT NOT NULL DEFAULT 5,
  ip_block_duration_hours INT NOT NULL DEFAULT 24,
  min_description_length INT NOT NULL DEFAULT 20,
  max_file_size_mb INT NOT NULL DEFAULT 10,
  allowed_file_types TEXT[] NOT NULL DEFAULT ARRAY['image/jpeg','image/png','image/webp','application/pdf'],
  detect_repeated_chars BOOLEAN NOT NULL DEFAULT true,
  detect_many_digits BOOLEAN NOT NULL DEFAULT true,
  check_first_equals_last BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.spam_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read spam rules" ON public.spam_rules FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Staff manage spam rules" ON public.spam_rules FOR ALL TO authenticated USING (true) WITH CHECK (true);

INSERT INTO public.spam_rules (id) VALUES (1);

-- =========================================================
-- BLOCKED IPS
-- =========================================================
CREATE TABLE public.blocked_ips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ip_address TEXT NOT NULL UNIQUE,
  reason TEXT,
  is_permanent BOOLEAN NOT NULL DEFAULT false,
  expires_at TIMESTAMPTZ,
  blocked_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.blocked_ips ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff read blocked ips" ON public.blocked_ips FOR SELECT TO authenticated USING (true);
CREATE POLICY "Staff manage blocked ips" ON public.blocked_ips FOR ALL TO authenticated USING (true) WITH CHECK (true);
-- Service role kan ook (default policy via auth.role())
CREATE POLICY "Service role manage blocked ips" ON public.blocked_ips FOR ALL TO public
  USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

CREATE INDEX idx_blocked_ips_ip ON public.blocked_ips(ip_address);

-- =========================================================
-- AUDIT LOGS
-- =========================================================
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_email TEXT,
  action TEXT NOT NULL,
  entity_type TEXT,
  entity_id TEXT,
  old_value JSONB,
  new_value JSONB,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff read audit logs" ON public.audit_logs FOR SELECT TO authenticated USING (true);
CREATE POLICY "Staff insert audit logs" ON public.audit_logs FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Service role insert audit logs" ON public.audit_logs FOR INSERT TO public
  WITH CHECK (auth.role() = 'service_role');

CREATE INDEX idx_audit_logs_created ON public.audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id);

-- =========================================================
-- CLAIMS: archived_at + deleted_at
-- =========================================================
ALTER TABLE public.claims
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deleted_at  TIMESTAMPTZ;

-- =========================================================
-- updated_at trigger helper (idempotent)
-- =========================================================
CREATE OR REPLACE FUNCTION public.tg_set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TRIGGER trg_employees_updated   BEFORE UPDATE ON public.employees    FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
CREATE TRIGGER trg_settings_updated    BEFORE UPDATE ON public.settings     FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
CREATE TRIGGER trg_spam_rules_updated  BEFORE UPDATE ON public.spam_rules   FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
