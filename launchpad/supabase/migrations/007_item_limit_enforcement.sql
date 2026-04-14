-- Migration: Server-side enforcement of free-tier item limit
--
-- Client-side gating (in Zustand store) is optimistic and can be bypassed by:
-- - Two concurrent popup instances both passing the 29→30 check
-- - A determined user calling the Supabase API directly
-- - A stale userTier due to a transient getUserTier() error
--
-- This trigger is the authoritative gate: any INSERT on items is rejected
-- if the user's tier is 'free' AND they already have >= 30 items.

CREATE OR REPLACE FUNCTION public.enforce_free_tier_item_limit()
RETURNS TRIGGER AS $$
DECLARE
  current_tier TEXT;
  item_count INT;
BEGIN
  -- Look up the user's tier (no RLS bypass needed — profiles is joinable)
  SELECT tier INTO current_tier
    FROM public.profiles
    WHERE id = NEW.user_id;

  -- Missing profile shouldn't happen (handle_new_user trigger creates one),
  -- but if it does, fail closed.
  IF current_tier IS NULL THEN
    RAISE EXCEPTION 'Profile not found for user %', NEW.user_id;
  END IF;

  -- Paid tier is unlimited
  IF current_tier = 'paid' THEN
    RETURN NEW;
  END IF;

  -- Free tier: count existing items for this user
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Only fire on INSERT — updates to existing items don't increase the count
CREATE TRIGGER enforce_item_limit_trigger
  BEFORE INSERT ON public.items
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_free_tier_item_limit();
