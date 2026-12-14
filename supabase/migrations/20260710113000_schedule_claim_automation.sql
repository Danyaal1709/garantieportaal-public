-- Claim automation:
-- 1. Auto-assign submitted claims after 24 hours.
-- 2. Remind the assigned admin when an open claim has no customer-facing
--    update for 3 days.
--
-- Both jobs reuse the Vault secret `email_worker_secret`.

INSERT INTO public.settings (key, value, description)
VALUES
  (
    'stale_claim_update_reminder_days',
    '3'::jsonb,
    'Aantal dagen zonder publieke klantupdate voordat de behandelaar een herinnering krijgt'
  )
ON CONFLICT (key) DO UPDATE
SET value = EXCLUDED.value,
    description = EXCLUDED.description,
    updated_at = now();

DO $$
BEGIN
  PERFORM cron.unschedule('auto-assign-claims');
EXCEPTION
  WHEN OTHERS THEN NULL;
END $$;

SELECT cron.schedule(
  'auto-assign-claims',
  '*/15 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://YOUR_PROJECT_REF.supabase.co/functions/v1/auto-assign-claims',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (
        SELECT decrypted_secret
        FROM vault.decrypted_secrets
        WHERE name = 'email_worker_secret'
        LIMIT 1
      )
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 10000
  );
  $$
);

DO $$
BEGIN
  PERFORM cron.unschedule('send-stale-claim-reminders');
EXCEPTION
  WHEN OTHERS THEN NULL;
END $$;

SELECT cron.schedule(
  'send-stale-claim-reminders',
  '0 8 * * *',
  $$
  SELECT net.http_post(
    url := 'https://YOUR_PROJECT_REF.supabase.co/functions/v1/send-stale-claim-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (
        SELECT decrypted_secret
        FROM vault.decrypted_secrets
        WHERE name = 'email_worker_secret'
        LIMIT 1
      )
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 10000
  );
  $$
);
