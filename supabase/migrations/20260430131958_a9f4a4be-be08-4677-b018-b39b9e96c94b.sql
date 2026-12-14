
-- Chat berichten per chat-afspraak
CREATE TABLE IF NOT EXISTS public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id uuid NOT NULL REFERENCES public.chat_appointments(id) ON DELETE CASCADE,
  claim_id uuid NOT NULL,
  sender_role text NOT NULL CHECK (sender_role IN ('customer','admin','system')),
  sender_name text,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS chat_messages_appointment_idx
  ON public.chat_messages(appointment_id, created_at);

CREATE INDEX IF NOT EXISTS chat_messages_claim_idx
  ON public.chat_messages(claim_id);

ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

-- Klant haalt chats op via edge function (service role). Public read laten we toe voor realtime
-- maar in de UI tonen we alleen na valide claim-lookup.
CREATE POLICY "Public read chat messages"
  ON public.chat_messages
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Staff manage chat messages"
  ON public.chat_messages
  FOR ALL
  TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY "Service role manage chat messages"
  ON public.chat_messages
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- Extra velden op chat_appointments voor sessie/lifecycle + reminders
ALTER TABLE public.chat_appointments
  ADD COLUMN IF NOT EXISTS customer_email text,
  ADD COLUMN IF NOT EXISTS reminder_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS started_at timestamptz,
  ADD COLUMN IF NOT EXISTS ended_at timestamptz;

-- Realtime publiceren
ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;
ALTER TABLE public.chat_messages REPLICA IDENTITY FULL;
