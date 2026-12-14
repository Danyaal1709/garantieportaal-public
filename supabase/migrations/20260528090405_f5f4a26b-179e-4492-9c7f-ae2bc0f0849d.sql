-- 1. claim_updates: remove anonymous read
DROP POLICY IF EXISTS "Anyone can read public updates" ON public.claim_updates;
REVOKE SELECT ON public.claim_updates FROM anon;

-- 2. employee_google_tokens: scope reads to own row (admin reads all)
DROP POLICY IF EXISTS "Staff read google tokens metadata" ON public.employee_google_tokens;
CREATE POLICY "Own google tokens or admin"
  ON public.employee_google_tokens
  FOR SELECT
  TO authenticated
  USING (
    employee_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  );

-- 3. settings: restrict anon to an allowlist of public keys
DROP POLICY IF EXISTS "Public read settings" ON public.settings;

CREATE POLICY "Public read whitelisted settings"
  ON public.settings
  FOR SELECT
  TO anon
  USING (
    key IN (
      'form_enabled',
      'form_disabled_message',
      'text_claim_form_notice',
      'text_landing_hero_title',
      'text_landing_hero_subtitle',
      'text_landing_cta_new_claim',
      'text_landing_cta_status',
      'text_landing_cta_aftersales',
      'text_landing_footer',
      'text_privacy_intro',
      'brand_name',
      'brand_logo_url',
      'brand_primary_color',
      'aftersales_enabled',
      'aftersales_intro'
    )
    OR key LIKE 'public.%'
  );

CREATE POLICY "Authenticated read all settings"
  ON public.settings
  FOR SELECT
  TO authenticated
  USING (true);

-- 4. claim-attachments: drop broad LIST/SELECT policy (URLs still work because bucket is public)
DROP POLICY IF EXISTS "Public read claim-attachments" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can read claim-attachments" ON storage.objects;