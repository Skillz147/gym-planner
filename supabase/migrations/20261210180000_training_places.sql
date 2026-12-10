-- Saved training places: optional equipment preset as a base, one default place.
alter table public.gyms
  add column if not exists base_access text
    check (base_access is null or base_access in ('full_gym', 'basic_gym', 'dumbbells', 'bodyweight')),
  add column if not exists is_default boolean not null default false,
  add column if not exists notes text,
  add column if not exists updated_at timestamptz not null default now();

create index if not exists gyms_user_default_idx on public.gyms (user_id) where is_default;
create index if not exists gym_equipment_gym_idx on public.gym_equipment (gym_id);

-- Existing accounts: their first home/gym (matching the profile) becomes the default,
-- with the profile's equipment choice as its base so nothing shrinks.
with pick as (
  select distinct on (g.user_id) g.id, p.equipment_access
  from public.gyms g
  join public.profiles p on p.id = g.user_id
  where not exists (select 1 from public.gyms d where d.user_id = g.user_id and d.is_default)
  order by g.user_id, (g.is_home = (p.training_location = 'home')) desc, g.created_at
)
update public.gyms g
set is_default = true,
    base_access = coalesce(g.base_access, pick.equipment_access)
from pick
where g.id = pick.id;
