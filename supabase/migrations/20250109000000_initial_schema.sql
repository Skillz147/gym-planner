-- Gym Planner — core schema with RLS
create extension if not exists "pgcrypto";

-- Profiles
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  timezone text not null default 'Africa/Lagos',
  experience_level text check (experience_level in ('beginner', 'intermediate', 'advanced')),
  goal text check (goal in ('general_fitness', 'fat_loss', 'muscle', 'strength')),
  days_per_week smallint check (days_per_week between 1 and 7),
  session_length_minutes smallint check (session_length_minutes between 15 and 180),
  preferred_training_times jsonb default '[]'::jsonb,
  injuries_limitations text,
  training_location text check (training_location in ('gym', 'home')),
  units text not null default 'metric' check (units in ('metric', 'imperial')),
  travel_minutes smallint default 20,
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notification_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  gym_in_30 boolean not null default true,
  time_to_leave boolean not null default true,
  missed_nudge boolean not null default true,
  weekly_summary boolean not null default true,
  updated_at timestamptz not null default now()
);

-- Exercise library (readable by authenticated users)
create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  muscle_groups text[] not null default '{}',
  equipment_tags text[] not null default '{}',
  difficulty text not null default 'beginner' check (difficulty in ('beginner', 'intermediate', 'advanced')),
  instructions text,
  created_at timestamptz not null default now()
);

alter table public.exercises enable row level security;
create policy "exercises_read_authenticated" on public.exercises
  for select to authenticated using (true);

-- Plan templates
create table public.plan_templates (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  experience_level text not null,
  goal text not null,
  days_per_week smallint not null,
  session_length_minutes smallint not null,
  created_at timestamptz not null default now()
);

alter table public.plan_templates enable row level security;
create policy "plan_templates_read" on public.plan_templates
  for select to authenticated using (true);

create table public.plan_template_days (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.plan_templates (id) on delete cascade,
  sort_order smallint not null,
  label text not null,
  focus text
);

alter table public.plan_template_days enable row level security;
create policy "plan_template_days_read" on public.plan_template_days
  for select to authenticated using (true);

create table public.plan_template_day_exercises (
  id uuid primary key default gen_random_uuid(),
  day_id uuid not null references public.plan_template_days (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id),
  sort_order smallint not null,
  target_sets smallint not null default 3,
  reps_min smallint not null default 8,
  reps_max smallint not null default 12,
  rest_seconds smallint not null default 90,
  notes text
);

alter table public.plan_template_day_exercises enable row level security;
create policy "plan_template_day_exercises_read" on public.plan_template_day_exercises
  for select to authenticated using (true);

-- User plans
create table public.user_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  template_id uuid references public.plan_templates (id),
  name text not null,
  is_active boolean not null default true,
  started_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index user_plans_user_id_idx on public.user_plans (user_id);

create table public.user_plan_days (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.user_plans (id) on delete cascade,
  sort_order smallint not null,
  label text not null,
  focus text
);

create table public.user_plan_day_exercises (
  id uuid primary key default gen_random_uuid(),
  day_id uuid not null references public.user_plan_days (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id),
  sort_order smallint not null,
  target_sets smallint not null default 3,
  reps_min smallint not null default 8,
  reps_max smallint not null default 12,
  rest_seconds smallint not null default 90,
  notes text
);

-- Gyms & equipment
create table public.gyms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  is_home boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.gym_equipment (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms (id) on delete cascade,
  name text not null,
  category text,
  equipment_tags text[] not null default '{}',
  photo_path text,
  identified_by_ai boolean not null default false,
  confirmed boolean not null default false,
  created_at timestamptz not null default now()
);

-- Scheduling
create table public.scheduled_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  user_plan_day_id uuid references public.user_plan_days (id) on delete set null,
  scheduled_at timestamptz not null,
  duration_minutes smallint not null default 60,
  status text not null default 'planned' check (status in ('planned', 'completed', 'skipped', 'missed')),
  is_rest_day boolean not null default false,
  is_one_off boolean not null default false,
  recurrence jsonb,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index scheduled_sessions_user_time_idx on public.scheduled_sessions (user_id, scheduled_at);

-- Workout logging
create table public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  scheduled_session_id uuid references public.scheduled_sessions (id) on delete set null,
  user_plan_day_id uuid references public.user_plan_days (id) on delete set null,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  notes text
);

create table public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  workout_session_id uuid not null references public.workout_sessions (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id),
  set_number smallint not null,
  reps smallint,
  weight_kg numeric(8, 2),
  rpe numeric(3, 1),
  notes text,
  created_at timestamptz not null default now()
);

-- Push & deliveries
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  unique (user_id, endpoint)
);

create table public.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  subscription_id uuid references public.push_subscriptions (id) on delete set null,
  kind text not null,
  idempotency_key text not null unique,
  title text not null,
  body text not null,
  payload jsonb,
  status text not null check (status in ('sent', 'failed', 'skipped')),
  error text,
  sent_at timestamptz not null default now()
);

create index notification_deliveries_user_idx on public.notification_deliveries (user_id, sent_at desc);

-- RLS: user-owned tables
alter table public.profiles enable row level security;
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);

alter table public.notification_preferences enable row level security;
create policy "notif_prefs_own" on public.notification_preferences
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

alter table public.user_plans enable row level security;
create policy "user_plans_own" on public.user_plans
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

alter table public.user_plan_days enable row level security;
create policy "user_plan_days_own" on public.user_plan_days for all using (
  exists (select 1 from public.user_plans p where p.id = plan_id and p.user_id = auth.uid())
) with check (
  exists (select 1 from public.user_plans p where p.id = plan_id and p.user_id = auth.uid())
);

alter table public.user_plan_day_exercises enable row level security;
create policy "user_plan_day_exercises_own" on public.user_plan_day_exercises for all using (
  exists (
    select 1 from public.user_plan_days d
    join public.user_plans p on p.id = d.plan_id
    where d.id = day_id and p.user_id = auth.uid()
  )
) with check (
  exists (
    select 1 from public.user_plan_days d
    join public.user_plans p on p.id = d.plan_id
    where d.id = day_id and p.user_id = auth.uid()
  )
);

alter table public.gyms enable row level security;
create policy "gyms_own" on public.gyms for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

alter table public.gym_equipment enable row level security;
create policy "gym_equipment_own" on public.gym_equipment for all using (
  exists (select 1 from public.gyms g where g.id = gym_id and g.user_id = auth.uid())
) with check (
  exists (select 1 from public.gyms g where g.id = gym_id and g.user_id = auth.uid())
);

alter table public.scheduled_sessions enable row level security;
create policy "scheduled_sessions_own" on public.scheduled_sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

alter table public.workout_sessions enable row level security;
create policy "workout_sessions_own" on public.workout_sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

alter table public.workout_sets enable row level security;
create policy "workout_sets_own" on public.workout_sets for all using (
  exists (select 1 from public.workout_sessions w where w.id = workout_session_id and w.user_id = auth.uid())
) with check (
  exists (select 1 from public.workout_sessions w where w.id = workout_session_id and w.user_id = auth.uid())
);

alter table public.push_subscriptions enable row level security;
create policy "push_subscriptions_own" on public.push_subscriptions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

alter table public.notification_deliveries enable row level security;
create policy "notification_deliveries_select_own" on public.notification_deliveries
  for select using (auth.uid() = user_id);

-- New user bootstrap
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, timezone)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)), 'Africa/Lagos');
  insert into public.notification_preferences (user_id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Storage bucket for equipment photos
insert into storage.buckets (id, name, public)
values ('equipment-photos', 'equipment-photos', false)
on conflict (id) do nothing;

create policy "equipment_photos_own" on storage.objects for all to authenticated using (
  bucket_id = 'equipment-photos' and (storage.foldername(name))[1] = auth.uid()::text
) with check (
  bucket_id = 'equipment-photos' and (storage.foldername(name))[1] = auth.uid()::text
);

-- Updated at trigger
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger scheduled_sessions_updated_at before update on public.scheduled_sessions
  for each row execute function public.set_updated_at();