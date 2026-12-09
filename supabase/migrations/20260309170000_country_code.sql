-- Athlete country for local food / diet coaching
alter table public.profiles
  add column if not exists country_code text;

comment on column public.profiles.country_code is
  'ISO-ish country code (NG, US, …) used for local diet coaching';
