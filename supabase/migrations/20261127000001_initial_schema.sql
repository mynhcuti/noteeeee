-- ============================================================================
-- GIRLFRIEND GUIDE — INITIAL PRODUCTION DATABASE SCHEMA & RLS
-- Migration: 20261127000001_initial_schema.sql
-- ============================================================================

-- 1. Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "unaccent";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- 2. Trigger Function for updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Immutable unaccent wrapper for indexing & Vietnamese full-text / trigram search
CREATE OR REPLACE FUNCTION public.immutable_unaccent(text)
RETURNS text
LANGUAGE sql
IMMUTABLE PARALLEL SAFE STRICT
AS $$
  SELECT public.unaccent('public.unaccent', $1);
$$;

-- ============================================================================
-- 3. CORE WORKSPACE & AUTHENTICATION TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.workspaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL DEFAULT '2 bọn mình',
  tagline TEXT NOT NULL DEFAULT 'Our little world, beautifully remembered.',
  relationship_start_date DATE,
  default_currency TEXT NOT NULL DEFAULT 'VND',
  default_language TEXT NOT NULL DEFAULT 'vi' CHECK (default_language IN ('vi', 'en')),
  timezone TEXT NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
  locked_note_passcode_hash TEXT,
  locked_note_hint TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  default_workspace_id UUID REFERENCES public.workspaces(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.workspace_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'partner')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, user_id)
);

-- Automatically create a profile row when a Supabase Auth user signs up
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email)
  VALUES (NEW.id, NEW.email)
  ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- Authorization helper used across all RLS policies
CREATE OR REPLACE FUNCTION public.is_workspace_member(target_workspace_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = target_workspace_id
      AND wm.user_id = auth.uid()
  );
$$;

CREATE TABLE IF NOT EXISTS public.relationship_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  slot TEXT NOT NULL CHECK (slot IN ('person_a', 'person_b')),
  display_name TEXT NOT NULL,
  nickname TEXT,
  avatar_url TEXT,
  intro TEXT,
  preferred_language TEXT NOT NULL DEFAULT 'vi' CHECK (preferred_language IN ('vi', 'en')),
  profile_color TEXT NOT NULL DEFAULT '#E8A0B5',
  is_her_profile BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, slot)
);

CREATE TABLE IF NOT EXISTS public.app_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL UNIQUE REFERENCES public.workspaces(id) ON DELETE CASCADE,
  dashboard_widgets JSONB NOT NULL DEFAULT '["welcome","couple_summary","duration","countdown","upcoming_dates","memories","journal","events","tasks","promises","wishlist","places","quick_note","ai_shortcut","monthly_summary"]'::jsonb,
  hidden_widgets JSONB NOT NULL DEFAULT '[]'::jsonb,
  theme_mode TEXT NOT NULL DEFAULT 'light' CHECK (theme_mode IN ('light', 'dark')),
  reduce_motion BOOLEAN NOT NULL DEFAULT false,
  date_format TEXT NOT NULL DEFAULT 'dd/MM/yyyy',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  author_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  action TEXT NOT NULL,
  summary TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 4. HER PROFILE, PREFERENCES, FOOD & LIFESTYLE, IMPORTANT PEOPLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.personal_information (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  author_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  entry_type TEXT NOT NULL DEFAULT 'fact' CHECK (entry_type IN ('primary_bio', 'fact', 'sizing', 'anniversary_note', 'relationship_note', 'custom')),
  full_name TEXT,
  nickname TEXT,
  date_of_birth DATE,
  occupation TEXT,
  profile_photo_url TEXT,
  title TEXT NOT NULL,
  value TEXT,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'general',
  image_urls TEXT[] NOT NULL DEFAULT '{}',
  tags TEXT[] NOT NULL DEFAULT '{}',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  author_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN (
    'colors', 'music', 'artists', 'movies', 'tv_shows', 'books',
    'activities', 'flowers', 'fragrances', 'places', 'fashion', 'accessories', 'other'
  )),
  description TEXT,
  rating SMALLINT CHECK (rating IS NULL OR (rating >= 1 AND rating <= 5)),
  image_url TEXT,
  confirmation_status TEXT NOT NULL DEFAULT 'observation' CHECK (confirmation_status IN ('confirmed', 'expressed', 'observation', 'unverified')),
  source_note TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  recorded_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.food_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  author_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  record_type TEXT NOT NULL CHECK (record_type IN (
    'favorite_dish', 'disliked_dish', 'favorite_drink', 'restriction',
    'restaurant', 'favorite_snack', 'eating_preference'
  )),
  sentiment TEXT NOT NULL DEFAULT 'like' CHECK (sentiment IN ('love', 'like', 'neutral', 'dislike', 'avoid')),
  reason TEXT,
  is_sensitive_health_note BOOLEAN NOT NULL DEFAULT false,
  confirmation_status TEXT NOT NULL DEFAULT 'confirmed' CHECK (confirmation_status IN ('confirmed', 'expressed', 'observation', 'unverified')),
  location_or_brand TEXT,
  image_url TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.lifestyle_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  author_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  record_type TEXT NOT NULL CHECK (record_type IN ('daily_habit', 'routine', 'lifestyle_note', 'sleep_rest', 'care_note')),
  time_of_day TEXT,
  description TEXT NOT NULL,
  is_sensitive BOOLEAN NOT NULL DEFAULT false,
  tags TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.important_people (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  author_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  relationship TEXT NOT NULL,
  photo_url TEXT,
  description TEXT,
  important_notes TEXT,
  birthday DATE,
  related_memory_ids UUID[] NOT NULL DEFAULT '{}',
  tags TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 5. EVENTS, MILESTONES & MEMORIES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  author_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'custom' CHECK (category IN (
    'birthday', 'anniversary', 'date', 'appointment', 'trip', 'special_occasion', 'custom'
  )),
  start_at TIMESTAMPTZ NOT NULL,
  end_at TIMESTAMPTZ,
  local_date DATE NOT NULL,
  is_all_day BOOLEAN NOT NULL DEFAULT false,
  recurrence_rule TEXT NOT NULL DEFAULT 'none' CHECK (recurrence_rule IN ('none', 'yearly', 'monthly', 'weekly')),
  color TEXT NOT NULL DEFAULT '#E8A0B5',
  location TEXT,
  show_countdown BOOLEAN NOT NULL DEFAULT false,
  reminder_days_before INTEGER[] NOT NULL DEFAULT '{1,7}',
  tags TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  author_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  milestone_date DATE NOT NULL,
  category TEXT NOT NULL DEFAULT 'memorable_experience',
  description TEXT,
  location TEXT,
  image_urls TEXT[] NOT NULL DEFAULT '{}',
  related_event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
  is_featured BOOLEAN NOT NULL DEFAULT false,
  tags TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  author_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  memory_date DATE NOT NULL DEFAULT CURRENT_DATE,
  story TEXT,
  location TEXT,
  mood TEXT,
  cover_image_url TEXT,
  image_urls TEXT[] NOT NULL DEFAULT '{}',
  related_event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
  related_milestone_id UUID REFERENCES public.milestones(id) ON DELETE SET NULL,
  is_favorite BOOLEAN NOT NULL DEFAULT false,
  tags TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 6. NOTES SYSTEM (WITH REVISIONS, ATTACHMENTS & LOCKED NOTES)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.note_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#E8A0B5',
  icon TEXT DEFAULT 'sticky-note',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, slug)
);

CREATE TABLE IF NOT EXISTS public.tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color TEXT DEFAULT '#F9E6EC',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, name)
);

CREATE TABLE IF NOT EXISTS public.notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  author_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  category_id UUID REFERENCES public.note_categories(id) ON DELETE SET NULL,
  category_name TEXT NOT NULL DEFAULT 'General',
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  excerpt TEXT,
  paper_style TEXT NOT NULL DEFAULT 'lined' CHECK (paper_style IN ('plain', 'lined', 'sticky_pink', 'sticky_cream', 'craft')),
  tags TEXT[] NOT NULL DEFAULT '{}',
  is_pinned BOOLEAN NOT NULL DEFAULT false,
  is_favorite BOOLEAN NOT NULL DEFAULT false,
  is_locked BOOLEAN NOT NULL DEFAULT false,
  note_passcode_hash TEXT,
  related_event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
  related_memory_id UUID REFERENCES public.memories(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.note_tags (
  note_id UUID NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  tag_id UUID NOT NULL REFERENCES public.tags(id) ON DELETE CASCADE,
  PRIMARY KEY (note_id, tag_id)
);

CREATE TABLE IF NOT EXISTS public.note_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  note_id UUID NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  author_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  file_name TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  public_or_signed_url TEXT,
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL CHECK (size_bytes >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.note_revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  note_id UUID NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  editor_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  revision_number INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 7. DAILY JOURNAL, PHOTO ALBUMS & MEMORY CAPSULES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.journal_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  author_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  mood TEXT,
  weather TEXT,
  location TEXT,
  photo_urls TEXT[] NOT NULL DEFAULT '{}',
  tags TEXT[] NOT NULL DEFAULT '{}',
  is_favorite BOOLEAN NOT NULL DEFAULT false,
  related_event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.photo_albums (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  author_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  cover_photo_url TEXT,
  album_date DATE,
  related_event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
  tags TEXT[] NOT NULL DEFAULT '{}',
  is_favorite BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  album_id UUID REFERENCES public.photo_albums(id) ON DELETE SET NULL,
  author_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  storage_path TEXT NOT NULL,
  url TEXT NOT NULL,
  thumbnail_url TEXT,
  caption TEXT,
  taken_date DATE,
  width INTEGER,
  height INTEGER,
  size_bytes BIGINT,
  related_event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
  related_journal_id UUID REFERENCES public.journal_entries(id) ON DELETE SET NULL,
  tags TEXT[] NOT NULL DEFAULT '{}',
  is_favorite BOOLEAN NOT NULL DEFAULT false,
  is_archived BOOLEAN NOT NULL DEFAULT false,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.memory_capsules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  author_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  recipient_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  cover_image_url TEXT,
  unlock_at TIMESTAMPTZ NOT NULL,
  is_opened BOOLEAN NOT NULL DEFAULT false,
  opened_at TIMESTAMPTZ,
  opened_by_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.memory_capsule_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  capsule_id UUID NOT NULL REFERENCES public.memory_capsules(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL CHECK (item_type IN ('letter', 'message', 'photo', 'journal_link', 'milestone_link', 'memory_link')),
  title TEXT,
  body TEXT,
  media_url TEXT,
  linked_entity_id UUID,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 8. PLANNING: TASKS, PLACES, PROMISES, BUCKET LIST, CARE TRACKER
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  author_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  assigned_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  category TEXT NOT NULL DEFAULT 'general',
  due_date DATE,
  reminder_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  tags TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.places (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  author_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  address TEXT,
  city TEXT,
  country TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'cafe',
  estimated_budget NUMERIC(14,2) CHECK (estimated_budget IS NULL OR estimated_budget >= 0),
  currency TEXT NOT NULL DEFAULT 'VND',
  website_url TEXT,
  photo_urls TEXT[] NOT NULL DEFAULT '{}',
  notes TEXT,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  visit_status TEXT NOT NULL DEFAULT 'wishlist' CHECK (visit_status IN ('wishlist', 'planned', 'visited')),
  visit_date DATE,
  related_memory_id UUID REFERENCES public.memories(id) ON DELETE SET NULL,
  tags TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.promises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  author_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  promiser_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  recipient_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  due_date DATE,
  status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed', 'postponed', 'cancelled')),
  completed_date DATE,
  related_event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
  notes TEXT,
  reminder_enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.bucket_list_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  author_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'experience',
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  target_date DATE,
  image_urls TEXT[] NOT NULL DEFAULT '{}',
  is_completed BOOLEAN NOT NULL DEFAULT false,
  completed_date DATE,
  related_memory_id UUID REFERENCES public.memories(id) ON DELETE SET NULL,
  tags TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.care_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  author_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  subject_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  entry_type TEXT NOT NULL CHECK (entry_type IN (
    'mood_checkin', 'thing_that_helps', 'support_preference',
    'happy_activity', 'avoid_situation', 'care_reminder'
  )),
  entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
  mood_label TEXT,
  title TEXT NOT NULL,
  details TEXT,
  reminder_frequency TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 9. GIFTS & BUDGET MANAGER
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.gift_wishlist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  author_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  recipient_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  description TEXT,
  image_url TEXT,
  product_url TEXT,
  estimated_price NUMERIC(14,2) CHECK (estimated_price IS NULL OR estimated_price >= 0),
  currency TEXT NOT NULL DEFAULT 'VND',
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  occasion TEXT,
  status TEXT NOT NULL DEFAULT 'wished' CHECK (status IN ('wished', 'planned', 'reserved', 'purchased', 'archived')),
  notes TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.gifts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  author_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  giver_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  recipient_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  wishlist_item_id UUID REFERENCES public.gift_wishlist(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  occasion TEXT,
  given_date DATE,
  actual_price NUMERIC(14,2) CHECK (actual_price IS NULL OR actual_price >= 0),
  currency TEXT NOT NULL DEFAULT 'VND',
  photo_url TEXT,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'given' CHECK (status IN ('idea', 'purchased', 'wrapped', 'given')),
  tags TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.budgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  author_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  period_month TEXT NOT NULL,
  planned_amount NUMERIC(14,2) NOT NULL CHECK (planned_amount >= 0),
  currency TEXT NOT NULL DEFAULT 'VND',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, category, period_month)
);

CREATE TABLE IF NOT EXISTS public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  author_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  paid_by_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  budget_id UUID REFERENCES public.budgets(id) ON DELETE SET NULL,
  related_gift_id UUID REFERENCES public.gifts(id) ON DELETE SET NULL,
  related_event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'dates',
  actual_amount NUMERIC(14,2) NOT NULL CHECK (actual_amount >= 0),
  currency TEXT NOT NULL DEFAULT 'VND',
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  payment_notes TEXT,
  receipt_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 10. NOTIFICATIONS & REMINDERS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL UNIQUE REFERENCES public.workspaces(id) ON DELETE CASCADE,
  in_app_enabled BOOLEAN NOT NULL DEFAULT true,
  email_enabled BOOLEAN NOT NULL DEFAULT false,
  email_recipient TEXT,
  web_push_enabled BOOLEAN NOT NULL DEFAULT false,
  reminder_intervals_days INTEGER[] NOT NULL DEFAULT '{0,1,7}',
  preferred_notify_time TIME NOT NULL DEFAULT '09:00:00',
  timezone TEXT NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.reminder_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  author_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  message TEXT,
  event_type TEXT NOT NULL CHECK (event_type IN (
    'birthday', 'anniversary', 'appointment', 'task_deadline',
    'promise_reminder', 'gift_reminder', 'event_reminder', 'custom'
  )),
  linked_entity_id UUID,
  trigger_at TIMESTAMPTZ NOT NULL,
  channels TEXT[] NOT NULL DEFAULT '{in_app}',
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_triggered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  action_url TEXT,
  is_read BOOLEAN NOT NULL DEFAULT false,
  is_dismissed BOOLEAN NOT NULL DEFAULT false,
  idempotency_key TEXT UNIQUE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth_key TEXT NOT NULL,
  user_agent TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.email_delivery_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  notification_id UUID REFERENCES public.notifications(id) ON DELETE SET NULL,
  channel TEXT NOT NULL DEFAULT 'email' CHECK (channel IN ('email', 'web_push')),
  recipient TEXT,
  subject TEXT,
  status TEXT NOT NULL CHECK (status IN ('sent', 'failed', 'skipped_unconfigured')),
  provider_message_id TEXT,
  error_message TEXT,
  idempotency_key TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 11. AI ASSISTANT
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.ai_provider_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL UNIQUE REFERENCES public.workspaces(id) ON DELETE CASCADE,
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  provider TEXT NOT NULL DEFAULT 'gemini' CHECK (provider IN ('gemini', 'openai', 'compatible')),
  model TEXT NOT NULL DEFAULT 'gemini-2.5-flash',
  base_url TEXT,
  encrypted_api_key TEXT,
  api_key_hint TEXT,
  temperature NUMERIC(3,2) NOT NULL DEFAULT 0.20 CHECK (temperature >= 0 AND temperature <= 2),
  max_context_items INTEGER NOT NULL DEFAULT 25 CHECK (max_context_items >= 5 AND max_context_items <= 100),
  include_journal_in_context BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  author_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL DEFAULT 'Cuộc trò chuyện mới',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ai_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  conversation_id UUID NOT NULL REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
  author_profile_id UUID REFERENCES public.relationship_profiles(id) ON DELETE SET NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  citations JSONB NOT NULL DEFAULT '[]'::jsonb,
  proposed_action JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 12. UPDATED_AT TRIGGERS
-- ============================================================================

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'workspaces', 'profiles', 'relationship_profiles', 'app_settings',
    'personal_information', 'preferences', 'food_preferences', 'lifestyle_records',
    'important_people', 'events', 'milestones', 'memories', 'notes',
    'journal_entries', 'photo_albums', 'photos', 'memory_capsules',
    'tasks', 'places', 'promises', 'bucket_list_items', 'care_entries',
    'gift_wishlist', 'gifts', 'budgets', 'expenses',
    'notification_preferences', 'reminder_rules', 'push_subscriptions',
    'ai_provider_settings', 'ai_conversations'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END;
$$;

-- ============================================================================
-- 13. INDEXES FOR PERFORMANCE & VIETNAMESE/ENGLISH SEARCH
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_workspace_members_user ON public.workspace_members(user_id);
CREATE INDEX IF NOT EXISTS idx_rel_profiles_workspace ON public.relationship_profiles(workspace_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_workspace_created ON public.activity_logs(workspace_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_preferences_workspace_cat ON public.preferences(workspace_id, category);
CREATE INDEX IF NOT EXISTS idx_food_preferences_workspace_type ON public.food_preferences(workspace_id, record_type);
CREATE INDEX IF NOT EXISTS idx_events_workspace_date ON public.events(workspace_id, local_date);
CREATE INDEX IF NOT EXISTS idx_milestones_workspace_date ON public.milestones(workspace_id, milestone_date DESC);
CREATE INDEX IF NOT EXISTS idx_memories_workspace_date ON public.memories(workspace_id, memory_date DESC);

CREATE INDEX IF NOT EXISTS idx_notes_workspace_pinned ON public.notes(workspace_id, is_pinned DESC, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_notes_tags_gin ON public.notes USING GIN(tags);
CREATE INDEX IF NOT EXISTS idx_notes_title_trgm ON public.notes USING GIN(public.immutable_unaccent(title) gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_journal_workspace_date ON public.journal_entries(workspace_id, entry_date DESC);
CREATE INDEX IF NOT EXISTS idx_photos_workspace_album ON public.photos(workspace_id, album_id) WHERE is_archived = false;
CREATE INDEX IF NOT EXISTS idx_capsules_workspace_unlock ON public.memory_capsules(workspace_id, unlock_at);

CREATE INDEX IF NOT EXISTS idx_tasks_workspace_status ON public.tasks(workspace_id, status, due_date);
CREATE INDEX IF NOT EXISTS idx_places_workspace_status ON public.places(workspace_id, visit_status);
CREATE INDEX IF NOT EXISTS idx_promises_workspace_status ON public.promises(workspace_id, status, due_date);
CREATE INDEX IF NOT EXISTS idx_wishlist_workspace_status ON public.gift_wishlist(workspace_id, status);
CREATE INDEX IF NOT EXISTS idx_gifts_workspace_date ON public.gifts(workspace_id, given_date DESC);
CREATE INDEX IF NOT EXISTS idx_expenses_workspace_date ON public.expenses(workspace_id, expense_date DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_workspace_unread ON public.notifications(workspace_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_messages_conversation ON public.ai_messages(conversation_id, created_at ASC);

-- ============================================================================
-- 14. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

-- Enable RLS on every application table
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.relationship_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personal_information ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lifestyle_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.important_people ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.note_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.note_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.note_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.note_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.photo_albums ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memory_capsules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memory_capsule_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.places ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bucket_list_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.care_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gift_wishlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reminder_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_delivery_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_provider_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (id = auth.uid());

CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (id = auth.uid());

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Workspaces policies
CREATE POLICY "Members can view their workspace"
  ON public.workspaces FOR SELECT
  TO authenticated
  USING (public.is_workspace_member(id) OR created_by = auth.uid());

CREATE POLICY "Authenticated user can bootstrap initial workspace"
  ON public.workspaces FOR INSERT
  TO authenticated
  WITH CHECK (created_by = auth.uid());

CREATE POLICY "Members can update their workspace"
  ON public.workspaces FOR UPDATE
  TO authenticated
  USING (public.is_workspace_member(id))
  WITH CHECK (public.is_workspace_member(id));

-- Workspace members policies
CREATE POLICY "Members can view workspace memberships"
  ON public.workspace_members FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_workspace_member(workspace_id));

CREATE POLICY "Creator can add self as workspace member"
  ON public.workspace_members FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = workspace_id AND w.created_by = auth.uid()
    )
  );

-- Standard workspace-scoped policies for all domain tables
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'relationship_profiles', 'app_settings', 'activity_logs',
    'personal_information', 'preferences', 'food_preferences', 'lifestyle_records',
    'important_people', 'events', 'milestones', 'memories',
    'note_categories', 'tags', 'notes', 'note_attachments', 'note_revisions',
    'journal_entries', 'photo_albums', 'photos', 'memory_capsules', 'memory_capsule_items',
    'tasks', 'places', 'promises', 'bucket_list_items', 'care_entries',
    'gift_wishlist', 'gifts', 'budgets', 'expenses',
    'notification_preferences', 'reminder_rules', 'notifications',
    'push_subscriptions', 'email_delivery_logs',
    'ai_provider_settings', 'ai_conversations', 'ai_messages'
  ]
  LOOP
    EXECUTE format(
      'CREATE POLICY "Workspace members full access on %I" ON public.%I FOR ALL TO authenticated USING (public.is_workspace_member(workspace_id)) WITH CHECK (public.is_workspace_member(workspace_id));',
      tbl, tbl
    );
  END LOOP;
END;
$$;

-- Note tags junction policy
CREATE POLICY "Workspace members full access on note_tags"
  ON public.note_tags FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.notes n
      WHERE n.id = note_id AND public.is_workspace_member(n.workspace_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.notes n
      WHERE n.id = note_id AND public.is_workspace_member(n.workspace_id)
    )
  );

-- ============================================================================
-- 15. SUPABASE STORAGE BUCKET & ACCESS POLICIES
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'scrapbook-media',
  'scrapbook-media',
  false,
  15728640, -- 15 MB per file limit
  ARRAY[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif',
    'application/pdf', 'text/plain'
  ]
)
ON CONFLICT (id) DO NOTHING;

-- Storage objects are organized under `<workspace_id>/<folder>/<filename>`
CREATE POLICY "Workspace members can read scrapbook media"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'scrapbook-media'
    AND (storage.foldername(name))[1] IS NOT NULL
    AND public.is_workspace_member(((storage.foldername(name))[1])::uuid)
  );

CREATE POLICY "Workspace members can upload scrapbook media"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'scrapbook-media'
    AND (storage.foldername(name))[1] IS NOT NULL
    AND public.is_workspace_member(((storage.foldername(name))[1])::uuid)
  );

CREATE POLICY "Workspace members can update scrapbook media"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'scrapbook-media'
    AND (storage.foldername(name))[1] IS NOT NULL
    AND public.is_workspace_member(((storage.foldername(name))[1])::uuid)
  );

CREATE POLICY "Workspace members can delete scrapbook media"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'scrapbook-media'
    AND (storage.foldername(name))[1] IS NOT NULL
    AND public.is_workspace_member(((storage.foldername(name))[1])::uuid)
  );
