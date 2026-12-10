-- Personal coaching: richer training profile, server-side coach reminder
-- snapshot, and per-reminder toggles.

alter table public.profiles
  add column if not exists equipment_access text,
  add column if not exists injury_areas text[] not null default '{}',
  add column if not exists focus_areas text[] not null default '{}',
  add column if not exists preferred_split text not null default 'auto',
  add column if not exists training_days smallint[] not null default '{}',
  add column if not exists coach_state jsonb;

alter table public.profiles
  drop constraint if exists profiles_equipment_access_check;
alter table public.profiles
  add constraint profiles_equipment_access_check
  check (equipment_access is null or equipment_access in ('full_gym', 'basic_gym', 'dumbbells', 'bodyweight'));

alter table public.profiles
  drop constraint if exists profiles_preferred_split_check;
alter table public.profiles
  add constraint profiles_preferred_split_check
  check (preferred_split in ('auto', 'full_body', 'upper_lower', 'push_pull_legs', 'body_part'));

alter table public.scheduled_sessions
  add column if not exists title text,
  add column if not exists focus text,
  add column if not exists summary text;

alter table public.notification_preferences
  add column if not exists workout_focus boolean not null default true,
  add column if not exists rest_day_tip boolean not null default true,
  add column if not exists protein_nudge boolean not null default true,
  add column if not exists hydration_nudge boolean not null default true;
