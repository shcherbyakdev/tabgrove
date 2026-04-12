-- Supabase migration: Launchpad initial schema
-- Run via Supabase Dashboard > SQL Editor, or supabase CLI

-- ===========================================
-- profiles table (extends auth.users)
-- ===========================================
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT,
  theme TEXT NOT NULL DEFAULT 'system' CHECK (theme IN ('light', 'dark', 'system')),
  provider TEXT NOT NULL DEFAULT 'google',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own profile"
  ON public.profiles FOR SELECT
  USING (id = auth.uid());

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid());

CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (id = auth.uid());

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, provider)
  VALUES (NEW.id, COALESCE(NEW.raw_app_meta_data->>'provider', 'google'));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

ALTER TABLE public.profiles ADD CONSTRAINT chk_profiles_name_length CHECK (char_length(name) <= 100);

-- ===========================================
-- spaces table
-- ===========================================
CREATE TABLE public.spaces (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color TEXT NOT NULL,
  icon TEXT NOT NULL,
  is_inbox BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_spaces_user_id ON public.spaces(user_id);

ALTER TABLE public.spaces ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own spaces"
  ON public.spaces FOR ALL
  USING (user_id = auth.uid());

ALTER TABLE public.spaces ADD CONSTRAINT chk_spaces_name_length CHECK (char_length(name) <= 100);
ALTER TABLE public.spaces ADD CONSTRAINT chk_spaces_color_length CHECK (char_length(color) <= 20);
ALTER TABLE public.spaces ADD CONSTRAINT chk_spaces_icon_length CHECK (char_length(icon) <= 50);

-- ===========================================
-- items table
-- ===========================================
CREATE TABLE public.items (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  space_id UUID NOT NULL REFERENCES public.spaces(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('link', 'task', 'note')),
  title TEXT NOT NULL,
  url TEXT,
  favicon TEXT,
  intent TEXT,
  scheduled_date TEXT,
  completed BOOLEAN NOT NULL DEFAULT false,
  completed_at BIGINT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_items_user_id ON public.items(user_id);
CREATE INDEX idx_items_space_id ON public.items(space_id);

ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own items"
  ON public.items FOR ALL
  USING (user_id = auth.uid());

ALTER TABLE public.items ADD CONSTRAINT chk_items_title_length CHECK (char_length(title) <= 500);
ALTER TABLE public.items ADD CONSTRAINT chk_items_url_length CHECK (char_length(url) <= 2000);
ALTER TABLE public.items ADD CONSTRAINT chk_items_favicon_length CHECK (char_length(favicon) <= 2000);
ALTER TABLE public.items ADD CONSTRAINT chk_items_intent_length CHECK (char_length(intent) <= 500);

-- ===========================================
-- updated_at triggers
-- ===========================================
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_updated_at_profiles
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER set_updated_at_spaces
  BEFORE UPDATE ON public.spaces
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER set_updated_at_items
  BEFORE UPDATE ON public.items
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- ===========================================
-- RPC: delete space with item reassignment (atomic)
-- ===========================================
CREATE OR REPLACE FUNCTION public.delete_space_with_reassign(
  p_space_id UUID,
  p_inbox_id UUID
)
RETURNS VOID AS $$
BEGIN
  -- Validate both spaces belong to the calling user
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ===========================================
-- Enable Realtime for items and spaces
-- ===========================================
ALTER PUBLICATION supabase_realtime ADD TABLE public.items;
ALTER PUBLICATION supabase_realtime ADD TABLE public.spaces;
