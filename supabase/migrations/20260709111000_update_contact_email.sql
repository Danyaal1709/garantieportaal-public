UPDATE public.settings
SET
  value = '"claims@example.com"'::jsonb,
  updated_at = now()
WHERE key = 'contact_email';
