-- Migration: Raise server-side item limit for free-only launch
--
-- The free-tier item limit moves from 30 to 500. Signed-in users get
-- Supabase sync with 500 items; local-only users are capped at 100
-- client-side by chrome.storage.sync capacity.
--
-- The trigger still checks profiles.tier so when Pro is reintroduced,
-- paid users bypass the limit automatically.

CREATE OR REPLACE FUNCTION public.enforce_free_tier_item_limit()
RETURNS TRIGGER AS $$
DECLARE
  current_tier TEXT;
  item_count INT;
BEGIN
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

  IF item_count >= 500 THEN
    RAISE EXCEPTION 'item_limit_reached'
      USING HINT = 'Free plan allows up to 500 items.',
            ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;
