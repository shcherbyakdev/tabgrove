-- Migration: Screenshot storage + tier system
-- Run via Supabase Dashboard > SQL Editor

-- ===========================================
-- Add tier column to profiles
-- ===========================================
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS tier TEXT NOT NULL DEFAULT 'free'
  CHECK (tier IN ('free', 'paid'));

-- ===========================================
-- Create screenshots storage bucket (private)
-- ===========================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'screenshots',
  'screenshots',
  false,
  5242880,        -- 5MB per file max
  ARRAY['image/jpeg']
)
ON CONFLICT (id) DO NOTHING;

-- ===========================================
-- RLS policies for screenshots bucket
-- ===========================================

-- Users can upload only to their own folder: {user_id}/{screenshot_id}.jpg
CREATE POLICY "Users can upload their own screenshots"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'screenshots'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Users can read only their own screenshots
CREATE POLICY "Users can read their own screenshots"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'screenshots'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Users can delete only their own screenshots
CREATE POLICY "Users can delete their own screenshots"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'screenshots'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
