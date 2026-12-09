-- Check-in / streak push preference flags for Buddy cron nudges
alter table public.notification_preferences
  add column if not exists daily_checkin boolean not null default true,
  add column if not exists streak_risk boolean not null default true,
  add column if not exists streak_kickstart boolean not null default true;

comment on column public.notification_preferences.daily_checkin is
  'Evening nudge when the athlete has not checked in yet today';
comment on column public.notification_preferences.streak_risk is
  'Late nudge when an active streak would die if they miss today';
comment on column public.notification_preferences.streak_kickstart is
  'Afternoon nudge while building toward the 3-day streak kickstart';
