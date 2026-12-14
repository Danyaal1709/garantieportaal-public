ALTER TABLE public.notification_recipients
  DROP CONSTRAINT IF EXISTS notification_recipients_notification_type_check;

ALTER TABLE public.notification_recipients
  ADD CONSTRAINT notification_recipients_notification_type_check
  CHECK (notification_type = ANY (ARRAY[
    'new_claim'::text,
    'claim_assigned'::text,
    'status_update'::text,
    'claim_approved'::text,
    'claim_rejected'::text,
    'internal_note'::text,
    'ip_blocked'::text
  ]));

CREATE UNIQUE INDEX IF NOT EXISTS notification_recipients_unique
  ON public.notification_recipients (notification_type, employee_id);