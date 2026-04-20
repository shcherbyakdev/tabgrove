-- Waitlist table for pre-launch email collection.
--
-- Visitors submit their email via the landing page form. Emails are stored
-- here until the Chrome Web Store listing goes live, at which point a
-- one-time launch notification is sent via Resend or similar.
--
-- RLS: anon users can INSERT (submit email) but cannot SELECT, UPDATE, or
-- DELETE (prevents email scraping). Only service_role can read the table.

CREATE TABLE IF NOT EXISTS public.waitlist (
  id              uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
  email           text        NOT NULL UNIQUE,
  consent_version text        NOT NULL DEFAULT 'v1',
  created_at      timestamptz DEFAULT now() NOT NULL
);

-- Consent version changelog (not enforced in DB — reference only):
-- v1: "I agree to receive a one-time launch notification." (pre-CWS)
-- v2: "I agree to receive a notification when Tabgrove Pro launches." (post-CWS)

-- Enable RLS
ALTER TABLE public.waitlist ENABLE ROW LEVEL SECURITY;

-- Allow anonymous inserts (the landing page form uses the anon key)
CREATE POLICY waitlist_anon_insert ON public.waitlist
  FOR INSERT
  TO anon
  WITH CHECK (true);

-- No SELECT/UPDATE/DELETE policies for anon — emails are write-only from
-- the public internet. Use service_role or the Studio UI to read the list.
