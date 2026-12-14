-- =========================================================
-- 1. Role infrastructure
-- =========================================================
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'app_role') THEN
    CREATE TYPE public.app_role AS ENUM ('admin', 'staff');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own roles" ON public.user_roles;
CREATE POLICY "Users read own roles" ON public.user_roles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Service role manage roles" ON public.user_roles;
CREATE POLICY "Service role manage roles" ON public.user_roles
  FOR ALL TO public
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  );
$$;

-- Convenience: any staff or admin
CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role IN ('staff','admin')
  );
$$;

-- Admin policy: only admins can list/manage roles
DROP POLICY IF EXISTS "Admins read all roles" ON public.user_roles;
CREATE POLICY "Admins read all roles" ON public.user_roles
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins manage roles" ON public.user_roles;
CREATE POLICY "Admins manage roles" ON public.user_roles
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- =========================================================
-- 2. Seed roles from existing employees
-- =========================================================
INSERT INTO public.user_roles (user_id, role)
SELECT u.id, 'staff'::public.app_role
FROM auth.users u
JOIN public.employees e ON lower(e.email) = lower(u.email)
WHERE e.is_active = true
ON CONFLICT (user_id, role) DO NOTHING;

-- Promote first employee to admin (oldest by created_at)
INSERT INTO public.user_roles (user_id, role)
SELECT u.id, 'admin'::public.app_role
FROM auth.users u
JOIN public.employees e ON lower(e.email) = lower(u.email)
WHERE e.is_active = true
ORDER BY e.created_at ASC
LIMIT 1
ON CONFLICT (user_id, role) DO NOTHING;

-- =========================================================
-- 3. Auto-grant 'staff' on signup if email matches an employee
-- =========================================================
CREATE OR REPLACE FUNCTION public.tg_grant_staff_role_on_signup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.employees
    WHERE lower(email) = lower(NEW.email) AND is_active = true
  ) THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'staff')
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS grant_staff_role_on_signup ON auth.users;
CREATE TRIGGER grant_staff_role_on_signup
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.tg_grant_staff_role_on_signup();

-- =========================================================
-- 4. Replace "USING (true)" staff policies with role-based ones
-- =========================================================

-- claims
DROP POLICY IF EXISTS "Authenticated staff can read all claims" ON public.claims;
CREATE POLICY "Staff read claims" ON public.claims
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "Authenticated staff can update claims" ON public.claims;
CREATE POLICY "Staff update claims" ON public.claims
  FOR UPDATE TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

-- claim_updates
DROP POLICY IF EXISTS "Authenticated staff can read all updates" ON public.claim_updates;
CREATE POLICY "Staff read all updates" ON public.claim_updates
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "Authenticated staff can insert updates" ON public.claim_updates;
CREATE POLICY "Staff insert updates" ON public.claim_updates
  FOR INSERT TO authenticated WITH CHECK (public.is_staff(auth.uid()));

-- employees
DROP POLICY IF EXISTS "Staff read employees" ON public.employees;
DROP POLICY IF EXISTS "Staff insert employees" ON public.employees;
DROP POLICY IF EXISTS "Staff update employees" ON public.employees;
DROP POLICY IF EXISTS "Staff delete employees" ON public.employees;
CREATE POLICY "Staff read employees" ON public.employees
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Admins insert employees" ON public.employees
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins update employees" ON public.employees
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins delete employees" ON public.employees
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin'));

-- settings
DROP POLICY IF EXISTS "Staff manage settings" ON public.settings;
CREATE POLICY "Admins manage settings" ON public.settings
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin'));

-- claim_statuses
DROP POLICY IF EXISTS "Staff manage claim statuses" ON public.claim_statuses;
CREATE POLICY "Admins manage claim statuses" ON public.claim_statuses
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin'));

-- audit_logs
DROP POLICY IF EXISTS "Staff read audit logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Staff insert audit logs" ON public.audit_logs;
CREATE POLICY "Staff read audit logs" ON public.audit_logs
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Staff insert audit logs" ON public.audit_logs
  FOR INSERT TO authenticated WITH CHECK (public.is_staff(auth.uid()));

-- blocked_ips
DROP POLICY IF EXISTS "Staff read blocked ips" ON public.blocked_ips;
DROP POLICY IF EXISTS "Staff manage blocked ips" ON public.blocked_ips;
CREATE POLICY "Staff read blocked ips" ON public.blocked_ips
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Admins manage blocked ips" ON public.blocked_ips
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin'));

-- ai_skills
DROP POLICY IF EXISTS "Staff read ai skills" ON public.ai_skills;
DROP POLICY IF EXISTS "Staff insert ai skills" ON public.ai_skills;
DROP POLICY IF EXISTS "Staff update ai skills" ON public.ai_skills;
DROP POLICY IF EXISTS "Staff delete ai skills" ON public.ai_skills;
CREATE POLICY "Staff read ai skills" ON public.ai_skills
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Admins manage ai skills" ON public.ai_skills
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin'));

-- ai_response_examples
DROP POLICY IF EXISTS "Staff read ai response examples" ON public.ai_response_examples;
DROP POLICY IF EXISTS "Staff insert ai response examples" ON public.ai_response_examples;
CREATE POLICY "Staff read ai response examples" ON public.ai_response_examples
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Staff insert ai response examples" ON public.ai_response_examples
  FOR INSERT TO authenticated WITH CHECK (public.is_staff(auth.uid()));

-- aftersales_settings
DROP POLICY IF EXISTS "Staff manage aftersales settings" ON public.aftersales_settings;
CREATE POLICY "Admins manage aftersales settings" ON public.aftersales_settings
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin'));

-- aftersales_appointments
DROP POLICY IF EXISTS "Staff manage aftersales appointments" ON public.aftersales_appointments;
CREATE POLICY "Staff manage aftersales appointments" ON public.aftersales_appointments
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

-- aftersales_invitations
DROP POLICY IF EXISTS "Staff manage aftersales invitations" ON public.aftersales_invitations;
CREATE POLICY "Staff manage aftersales invitations" ON public.aftersales_invitations
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

-- chat_appointments
DROP POLICY IF EXISTS "Staff manage appointments" ON public.chat_appointments;
CREATE POLICY "Staff manage chat appointments" ON public.chat_appointments
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

-- chat_messages
DROP POLICY IF EXISTS "Staff manage chat messages" ON public.chat_messages;
CREATE POLICY "Staff manage chat messages" ON public.chat_messages
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

-- employee_availability
DROP POLICY IF EXISTS "Staff manage availability" ON public.employee_availability;
CREATE POLICY "Staff manage availability" ON public.employee_availability
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

-- employee_google_tokens
DROP POLICY IF EXISTS "Staff read google tokens metadata" ON public.employee_google_tokens;
DROP POLICY IF EXISTS "Staff delete google tokens" ON public.employee_google_tokens;
CREATE POLICY "Staff read google tokens metadata" ON public.employee_google_tokens
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Staff delete google tokens" ON public.employee_google_tokens
  FOR DELETE TO authenticated USING (public.is_staff(auth.uid()));

-- notification_recipients
DROP POLICY IF EXISTS "Staff read notif recipients" ON public.notification_recipients;
DROP POLICY IF EXISTS "Staff manage notif recipients" ON public.notification_recipients;
CREATE POLICY "Staff read notif recipients" ON public.notification_recipients
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Admins manage notif recipients" ON public.notification_recipients
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin'));

-- spam_rules
DROP POLICY IF EXISTS "Staff manage spam rules" ON public.spam_rules;
CREATE POLICY "Admins manage spam rules" ON public.spam_rules
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin'));

-- spam_logs (already SELECT-only for authenticated)
DROP POLICY IF EXISTS "Authenticated staff can read spam logs" ON public.spam_logs;
CREATE POLICY "Staff read spam logs" ON public.spam_logs
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

-- lookup_attempts
DROP POLICY IF EXISTS "Staff read lookup attempts" ON public.lookup_attempts;
CREATE POLICY "Staff read lookup attempts" ON public.lookup_attempts
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));