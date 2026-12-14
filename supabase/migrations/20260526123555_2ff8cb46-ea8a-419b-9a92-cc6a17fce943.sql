
-- Security hardening: prevent staff from reading Google access/refresh tokens via direct SQL
REVOKE SELECT ON public.employee_google_tokens FROM authenticated, anon;
GRANT SELECT (id, employee_id, google_email, calendar_id, expiry_at, scopes, created_at, updated_at) ON public.employee_google_tokens TO authenticated;

-- Allow staff to disconnect Google (delete the token row); edge functions still own all other writes via service role
CREATE POLICY "Staff delete google tokens"
ON public.employee_google_tokens
FOR DELETE
TO authenticated
USING (true);
