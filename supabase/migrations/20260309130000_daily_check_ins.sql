-- Daily check-ins + streak/rewards progress (source of truth when signed in)

create table public.daily_check_ins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  date_local date not null,
  checked_at timestamptz not null default now(),
  note text,
  created_at timestamptz not null default now(),
  unique (user_id, date_local)
);

create index daily_check_ins_user_date_idx
  on public.daily_check_ins (user_id, date_local desc);

create table public.check_in_progress (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  weekly_goal smallint not null default 7 check (weekly_goal between 1 and 7),
  streak_goal smallint not null default 7 check (streak_goal between 3 and 365),
  points integer not null default 0 check (points >= 0),
  unlocked_reward_ids text[] not null default '{}',
  claimed_reward_ids text[] not null default '{}',
  -- Raw consecutive days (streak becomes "active" in app at >= 3)
  consecutive_days integer not null default 0 check (consecutive_days >= 0),
  best_streak integer not null default 0 check (best_streak >= 0),
  streak_active boolean not null default false,
  last_check_in_date date,
  last_checked_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.daily_check_ins enable row level security;
create policy "daily_check_ins_own" on public.daily_check_ins
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

alter table public.check_in_progress enable row level security;
create policy "check_in_progress_own" on public.check_in_progress
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create trigger check_in_progress_updated_at
  before update on public.check_in_progress
  for each row execute function public.set_updated_at();

comment on table public.daily_check_ins is
  'One check-in per user per local calendar day';
comment on table public.check_in_progress is
  'Check-in goals, points, rewards, and live streak state';
