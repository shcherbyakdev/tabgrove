-- Add screenshot_id column to items table
ALTER TABLE public.items
  ADD COLUMN IF NOT EXISTS screenshot_id TEXT;
