-- DEV-ONLY Migration: Mock payments for local testing
--
-- Adds a SECURITY DEFINER RPC that lets the authenticated user toggle
-- their own tier without going through Stripe. This bypasses the
-- tier-lockdown RLS from migration 005.
--
-- IMPORTANT: DO NOT RUN THIS IN PRODUCTION.
-- Remove or skip this migration before deploying to production users.
-- This exists only to enable local dev/testing of the upgrade flow
-- without a Stripe account.

CREATE OR REPLACE FUNCTION public.dev_mock_upgrade(target_tier TEXT)
RETURNS VOID AS $$
BEGIN
  -- Validate tier value
  IF target_tier NOT IN ('free', 'paid') THEN
    RAISE EXCEPTION 'Invalid tier: %. Must be free or paid.', target_tier;
  END IF;

  -- Only affect the calling user's own row
  UPDATE public.profiles
    SET tier = target_tier,
        updated_at = now()
    WHERE id = auth.uid();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Restrict execution to authenticated users (not anon)
REVOKE ALL ON FUNCTION public.dev_mock_upgrade(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dev_mock_upgrade(TEXT) TO authenticated;
