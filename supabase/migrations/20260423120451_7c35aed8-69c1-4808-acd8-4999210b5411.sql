
-- =========================
-- CLAIMS TABLE
-- =========================
DROP POLICY IF EXISTS "Open access - claims delete" ON public.claims;
DROP POLICY IF EXISTS "Open access - claims insert" ON public.claims;
DROP POLICY IF EXISTS "Open access - claims select" ON public.claims;
DROP POLICY IF EXISTS "Open access - claims update" ON public.claims;

-- Anyone can insert a claim (customers have no login)
CREATE POLICY "Anyone can insert claims"
ON public.claims
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- Anyone can read claims (customers look up status by invoice/license plate)
CREATE POLICY "Anyone can read claims"
ON public.claims
FOR SELECT
TO anon, authenticated
USING (true);

-- Only authenticated staff can update claims
CREATE POLICY "Authenticated staff can update claims"
ON public.claims
FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

-- No DELETE policy = no one can delete

-- =========================
-- CLAIM_UPDATES TABLE
-- =========================
DROP POLICY IF EXISTS "Open access - claim_updates delete" ON public.claim_updates;
DROP POLICY IF EXISTS "Open access - claim_updates insert" ON public.claim_updates;
DROP POLICY IF EXISTS "Open access - claim_updates select" ON public.claim_updates;
DROP POLICY IF EXISTS "Open access - claim_updates update" ON public.claim_updates;

-- Anyone can read public updates (is_internal = false)
CREATE POLICY "Anyone can read public updates"
ON public.claim_updates
FOR SELECT
TO anon, authenticated
USING (is_internal = false);

-- Authenticated staff can read all updates including internal notes
CREATE POLICY "Authenticated staff can read all updates"
ON public.claim_updates
FOR SELECT
TO authenticated
USING (true);

-- Only authenticated staff can insert updates
CREATE POLICY "Authenticated staff can insert updates"
ON public.claim_updates
FOR INSERT
TO authenticated
WITH CHECK (true);

-- No UPDATE or DELETE policies = no one can update or delete

-- =========================
-- STORAGE: claim-attachments
-- =========================
DROP POLICY IF EXISTS "Anyone can upload claim attachments" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can read claim attachments" ON storage.objects;
DROP POLICY IF EXISTS "Public read claim-attachments" ON storage.objects;
DROP POLICY IF EXISTS "Public upload claim-attachments" ON storage.objects;

-- Anyone can upload to claim-attachments
CREATE POLICY "Anyone can upload claim attachments"
ON storage.objects
FOR INSERT
TO anon, authenticated
WITH CHECK (bucket_id = 'claim-attachments');

-- Anyone can read claim-attachments
CREATE POLICY "Anyone can read claim attachments"
ON storage.objects
FOR SELECT
TO anon, authenticated
USING (bucket_id = 'claim-attachments');

-- No DELETE/UPDATE policy on claim-attachments
