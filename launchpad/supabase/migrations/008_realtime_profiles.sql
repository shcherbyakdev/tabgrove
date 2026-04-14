-- Migration: Enable Realtime on profiles for live tier updates
--
-- When a Stripe webhook flips profiles.tier='paid', we want the extension
-- UI to reflect the change immediately without requiring a manual tab
-- refresh or a click on the "Refresh subscription status" button.
--
-- Realtime respects RLS, and the existing "Users can read own profile"
-- policy (id = auth.uid()) ensures each client only receives events for
-- its own profile row — no cross-user leakage.

ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
