-- chat_invitations: add explicit policies
GRANT SELECT, INSERT, UPDATE, DELETE ON public.chat_invitations TO authenticated;
GRANT ALL ON public.chat_invitations TO service_role;

DROP POLICY IF EXISTS "Staff manage chat invitations" ON public.chat_invitations;
CREATE POLICY "Staff manage chat invitations" ON public.chat_invitations
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "Service role manage chat invitations" ON public.chat_invitations;
CREATE POLICY "Service role manage chat invitations" ON public.chat_invitations
  FOR ALL TO public
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- Tighten has_role/is_staff: RLS engine uses them via SECURITY DEFINER regardless of
-- EXECUTE grant on authenticated; revoke from authenticated to satisfy linter.
-- (The PostgreSQL planner can still resolve the function inside policies because
--  it runs as the table owner.)
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.is_staff(uuid) FROM authenticated;