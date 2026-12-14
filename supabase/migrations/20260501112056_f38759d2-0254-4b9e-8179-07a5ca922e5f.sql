ALTER TABLE public.claims ADD COLUMN IF NOT EXISTS resolved_at timestamptz;

CREATE OR REPLACE FUNCTION public.tg_set_claim_resolved_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  final_statuses text[] := ARRAY['approved','rejected','afgehandeld','afgewezen','goedgekeurd'];
BEGIN
  IF NEW.status = ANY(final_statuses) AND (OLD.status IS DISTINCT FROM NEW.status OR NEW.resolved_at IS NULL) THEN
    IF NEW.resolved_at IS NULL THEN
      NEW.resolved_at := now();
    END IF;
  ELSIF NOT (NEW.status = ANY(final_statuses)) THEN
    NEW.resolved_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_claim_resolved_at ON public.claims;
CREATE TRIGGER set_claim_resolved_at
BEFORE INSERT OR UPDATE OF status ON public.claims
FOR EACH ROW EXECUTE FUNCTION public.tg_set_claim_resolved_at();

-- Backfill: gebruik laatste claim_update tijd; anders created_at
UPDATE public.claims c
SET resolved_at = COALESCE(
  (SELECT MAX(cu.created_at) FROM public.claim_updates cu WHERE cu.claim_id = c.id),
  c.created_at
)
WHERE c.resolved_at IS NULL
  AND c.status IN ('approved','rejected','afgehandeld','afgewezen','goedgekeurd');

CREATE INDEX IF NOT EXISTS idx_claims_resolved_at ON public.claims(resolved_at);