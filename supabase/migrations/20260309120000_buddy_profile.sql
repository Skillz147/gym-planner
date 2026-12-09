-- Trainer intake profile (Buddy intro) stored on profiles
alter table public.profiles
  add column if not exists buddy_profile jsonb;

comment on column public.profiles.buddy_profile is
  'Buddy personal-trainer intake: preferred_name, why, coaching_style, energy, accountability, notes';
