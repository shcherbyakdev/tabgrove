-- Migration: Security hardening
--
-- Addresses findings from security review:
--   H1 — SECURITY DEFINER functions lack SET search_path (role escalation surface)
--   H2 — Item limit trigger has TOCTOU race under READ COMMITTED
--   H3 — Screenshots storage bucket missing explicit UPDATE policy
--
-- All changes are idempotent: functions are CREATE OR REPLACE, policies use
-- CREATE POLICY guarded with DROP POLICY IF EXISTS for re-application safety.

-- ============================================================================
-- H1: Pin search_path on all SECURITY DEFINER functions
--
-- Without an explicit search_path, a SECURITY DEFINER function runs with the
-- definer's schema resolution. If an attacker can create objects in another
-- schema earlier in the search path, they can shadow public.* tables and
-- hijack the function. Supabase's DB linter flags this; pinning to
-- `public, pg_temp` eliminates the surface.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, provider)
  VALUES (NEW.id, COALESCE(NEW.raw_app_meta_data->>'provider', 'google'));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.delete_space_with_reassign(
  p_space_id UUID,
  p_inbox_id UUID
)
RETURNS VOID AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.spaces
    WHERE id = p_space_id AND user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Invalid space';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.spaces
    WHERE id = p_inbox_id AND user_id = auth.uid() AND is_inbox = true
  ) THEN
    RAISE EXCEPTION 'Invalid inbox space';
  END IF;

  UPDATE public.items SET space_id = p_inbox_id, updated_at = now()
    WHERE space_id = p_space_id AND user_id = auth.uid();
  DELETE FROM public.spaces
    WHERE id = p_space_id AND user_id = auth.uid();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- ============================================================================
-- H2: Serialize item-limit enforcement with a per-user advisory lock
--
-- Under READ COMMITTED, two concurrent INSERTs can both see count=29 and
-- both commit, landing the user at 31 items. pg_advisory_xact_lock
-- serializes writes for the same user_id within the transaction scope so
-- the count check and insert are effectively atomic without a table lock.
-- H1 search_path hardening applied here too.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.enforce_free_tier_item_limit()
RETURNS TRIGGER AS $$
DECLARE
  current_tier TEXT;
  item_count INT;
BEGIN
  -- Serialize all concurrent INSERTs for the same user so the count-then-check
  -- sequence below cannot be beaten by a concurrent transaction. The lock is
  -- released automatically at end of transaction.
  PERFORM pg_advisory_xact_lock(hashtext(NEW.user_id::text));

  SELECT tier INTO current_tier
    FROM public.profiles
    WHERE id = NEW.user_id;

  IF current_tier IS NULL THEN
    RAISE EXCEPTION 'Profile not found for user %', NEW.user_id;
  END IF;

  IF current_tier = 'paid' THEN
    RETURN NEW;
  END IF;

  SELECT COUNT(*) INTO item_count
    FROM public.items
    WHERE user_id = NEW.user_id;

  IF item_count >= 30 THEN
    RAISE EXCEPTION 'item_limit_reached'
      USING HINT = 'Free plan allows up to 30 items. Upgrade to Pro for unlimited.',
            ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- ============================================================================
-- H3: Explicit UPDATE policy on screenshots bucket
--
-- Supabase Storage UPDATEs (overwrites) require their own policy; absence
-- means version-dependent behavior. The application uses upsert:false so
-- it never triggers UPDATE, but a user calling the Storage REST API
-- directly could. Lock it to the same user-folder rule as INSERT/SELECT/
-- DELETE.
-- ============================================================================

DROP POLICY IF EXISTS "Users can update their own screenshots" ON storage.objects;
CREATE POLICY "Users can update their own screenshots"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'screenshots'
  AND (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'screenshots'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
