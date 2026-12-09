-- Meal + growth push preference flags
alter table public.notification_preferences
  add column if not exists meal_breakfast boolean not null default true,
  add column if not exists meal_lunch boolean not null default true,
  add column if not exists meal_dinner boolean not null default true,
  add column if not exists meal_snack boolean not null default true,
  add column if not exists morning_focus boolean not null default true,
  add column if not exists midday_log boolean not null default true,
  add column if not exists evening_grow boolean not null default true;

comment on column public.notification_preferences.meal_breakfast is
  'Push when it is breakfast time with today’s meal items';
comment on column public.notification_preferences.meal_lunch is
  'Push when it is lunch time with today’s meal items';
comment on column public.notification_preferences.meal_dinner is
  'Push when it is dinner time with today’s meal items';
comment on column public.notification_preferences.meal_snack is
  'Push when it is snack time with today’s meal items';
comment on column public.notification_preferences.morning_focus is
  'Morning habit nudge — schedule + meals';
comment on column public.notification_preferences.midday_log is
  'Midday nudge — eat on plan + log work';
comment on column public.notification_preferences.evening_grow is
  'Evening growth / check-in nudge';
