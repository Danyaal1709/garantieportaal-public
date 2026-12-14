REVOKE EXECUTE ON FUNCTION public.tg_set_updated_at() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.tg_set_claim_resolved_at() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.tg_grant_staff_role_on_signup() FROM anon, authenticated, public;