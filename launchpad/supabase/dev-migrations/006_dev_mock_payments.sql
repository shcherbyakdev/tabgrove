-- DEV-ONLY Migration: Mock payments for local testing
--
-- Adds a SECURITY DEFINER RPC that lets the authenticated user toggle
-- their own tier without going through Stripe. This bypasses the
-- tier-lockdown RLS from migration 005.
--
-- IMPORTANT: DO NOT RUN THIS IN PRODUCTION.
-- This file lives under supabase/dev-migrations/ (NOT supabase/migrations/)
-- so `supabase db push` and CI automation will not pick it up.
--
-- To apply locally, run:
--   docker exec -i supabase_db_launchpad psql -U postgres -d postgres \
--     < supabase/dev-migrations/006_dev_mock_payments.sql
-- or paste into the local Studio SQL editor at http://127.0.0.1:54323
--
-- The function also contains a runtime guard that aborts unless a
-- dev-marker table (__dev_mode_enabled) exists. Running this script
-- creates the marker. Hosted projects would need the marker created
-- manually by a DB admin, providing defense-in-depth beyond the
-- file location.

-- 1. Marker table — its mere existence enables the RPC.
--    In production, DB admins would never create this table; in dev,
--    running this migration creates it automatically.
CREATE TABLE IF NOT EXISTS public.__dev_mode_enabled (
  id INT PRIMARY KEY DEFAULT 1,
  enabled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT single_row CHECK (id = 1)
);
INSERT INTO public.__dev_mode_enabled (id) VALUES (1) ON CONFLICT DO NOTHING;

-- Lock down the marker: only service role can read/write
ALTER TABLE public.__dev_mode_enabled ENABLE ROW LEVEL SECURITY;
-- No policies → RLS denies all access from anon/authenticated roles.
-- Only service role (which bypasses RLS) can see it.

-- 2. The RPC with the guard
CREATE OR REPLACE FUNCTION public.dev_mock_upgrade(target_tier TEXT)
RETURNS VOID AS $$
BEGIN
  -- Runtime guard: require the dev marker to exist.
  -- In production, this table will not exist, so the function errors out.
  IF NOT EXISTS (SELECT 1 FROM public.__dev_mode_enabled WHERE id = 1) THEN
    RAISE EXCEPTION 'dev_mock_upgrade is disabled in this environment';
  END IF;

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
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Restrict execution to authenticated users (not anon)
REVOKE ALL ON FUNCTION public.dev_mock_upgrade(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dev_mock_upgrade(TEXT) TO authenticated;
