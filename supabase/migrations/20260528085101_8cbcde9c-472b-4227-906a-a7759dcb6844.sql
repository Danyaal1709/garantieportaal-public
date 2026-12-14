-- Realtime: enable full row data + add tables to publication
ALTER TABLE public.chat_messages REPLICA IDENTITY FULL;
ALTER TABLE public.chat_appointments REPLICA IDENTITY FULL;

DO $$
BEGIN
  BEGIN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages';
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_appointments';
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END $$;

-- Strip public read on chat_messages (PII). Customer chat is served via edge function with service role.
DROP POLICY IF EXISTS "Public read chat messages" ON public.chat_messages;
REVOKE SELECT ON public.chat_messages FROM anon;