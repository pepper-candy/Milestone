-- Solo Challenge Mode: is_solo, session EXP rate, session notes
-- Run in Supabase SQL Editor (run the whole script).

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_solo boolean NOT NULL DEFAULT false;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS session_exp_per_hour numeric NOT NULL DEFAULT 0.5;

ALTER TABLE public.sessions
  ADD COLUMN IF NOT EXISTS session_note text;

COMMENT ON COLUMN public.profiles.is_solo IS
  'True when account is Solo Challenge (is_child + self-authoring; no family links).';

COMMENT ON COLUMN public.profiles.session_exp_per_hour IS
  'EXP credited per hour of study session for this profile (solo-editable; default 0.5).';

COMMENT ON COLUMN public.sessions.session_note IS
  'Optional short note claimed after a solo session ends.';
