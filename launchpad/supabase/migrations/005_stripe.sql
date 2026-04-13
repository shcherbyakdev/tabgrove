-- Migration: Stripe payment integration
-- Adds Stripe billing columns to profiles and fixes RLS to prevent
-- client-side tier spoofing (P0 security fix).

-- ===========================================
-- Add Stripe columns to profiles
-- ===========================================
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS stripe_subscription_id TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS subscription_period_end TIMESTAMPTZ;

-- ===========================================
-- Fix RLS: prevent client from writing tier/stripe columns
--
-- The existing "Users can update own profile" policy allows
-- unrestricted UPDATE — a client could set tier='paid' directly.
-- Replace with a column-restricted policy that blocks writes to
-- tier, stripe_customer_id, stripe_subscription_id, and
-- subscription_period_end. The webhook Edge Function uses the
-- service role key (bypasses RLS) to update these columns.
-- ===========================================
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;

CREATE POLICY "Users can update own non-billing profile"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND tier IS NOT DISTINCT FROM (SELECT tier FROM public.profiles WHERE id = auth.uid())
    AND stripe_customer_id IS NOT DISTINCT FROM (SELECT stripe_customer_id FROM public.profiles WHERE id = auth.uid())
    AND stripe_subscription_id IS NOT DISTINCT FROM (SELECT stripe_subscription_id FROM public.profiles WHERE id = auth.uid())
    AND subscription_period_end IS NOT DISTINCT FROM (SELECT subscription_period_end FROM public.profiles WHERE id = auth.uid())
  );
