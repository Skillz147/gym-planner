-- Athlete body metrics for Buddy programming (height/weight/age/sex)

alter table public.profiles
  add column if not exists height_cm numeric(5, 1)
    check (height_cm is null or (height_cm >= 90 and height_cm <= 250)),
  add column if not exists weight_kg numeric(5, 1)
    check (weight_kg is null or (weight_kg >= 30 and weight_kg <= 400)),
  add column if not exists age_years smallint
    check (age_years is null or (age_years >= 13 and age_years <= 100)),
  add column if not exists sex text
    check (sex is null or sex in ('female', 'male', 'unspecified'));

comment on column public.profiles.height_cm is
  'Athlete height in centimeters; Buddy uses for programming context';
comment on column public.profiles.weight_kg is
  'Athlete bodyweight in kilograms; Buddy uses for load / conditioning context';
comment on column public.profiles.age_years is
  'Approximate age; Buddy uses for recovery / intensity heuristics';
comment on column public.profiles.sex is
  'Optional biological sex for programming heuristics (female/male/unspecified)';
