-- Align beginner template days/exercises with safer beginner progressions

update public.plan_templates
set
  name = 'Beginner Full Body',
  description = 'Two easy full-body days beginners can recover from. Light loads, clear patterns, rest between sessions.',
  session_length_minutes = 40
where slug = 'beginner-3day-fullbody-ab';

update public.plan_template_days d
set label = 'Squat & push', focus = 'Legs, chest, and easy core'
from public.plan_templates t
where d.template_id = t.id
  and t.slug = 'beginner-3day-fullbody-ab'
  and d.sort_order = 1;

update public.plan_template_days d
set label = 'Hinge & pull', focus = 'Hips, shoulders, and balance'
from public.plan_templates t
where d.template_id = t.id
  and t.slug = 'beginner-3day-fullbody-ab'
  and d.sort_order = 2;

-- Ensure beginner-friendly exercises exist
insert into public.exercises (slug, name, description, muscle_groups, equipment_tags, difficulty, instructions) values
('bodyweight-squat', 'Bodyweight Squat', 'Unload squat pattern', array['quads','glutes'], array['bodyweight'], 'beginner', 'Feet about shoulder width. Sit back, knees track over toes.'),
('incline-push-up', 'Incline Push-up', 'Easier horizontal press', array['chest','triceps','core'], array['bodyweight'], 'beginner', 'Hands on a bench or wall if floor push-ups are too hard.'),
('glute-bridge', 'Glute Bridge', 'Beginner hip hinge', array['glutes','hamstrings'], array['bodyweight'], 'beginner', 'Lie on your back, drive through heels, squeeze glutes at the top.'),
('dumbbell-rdl', 'Dumbbell Romanian Deadlift', 'Light hinge pattern', array['hamstrings','glutes','back'], array['dumbbell'], 'beginner', 'Soft knees, push hips back, light dumbbells close to legs.'),
('dumbbell-shoulder-press', 'Seated Dumbbell Shoulder Press', 'Light vertical press', array['shoulders','triceps'], array['dumbbell'], 'beginner', 'Seated or standing with light DBs — ribs down, press overhead.'),
('band-row', 'Band / Towel Row', 'Beginner horizontal pull', array['back','biceps'], array['bodyweight','dumbbell'], 'beginner', 'Row with a band or by hinging and pulling light DBs to your hips.'),
('reverse-lunge', 'Reverse Lunge', 'Beginner unilateral leg', array['quads','glutes'], array['bodyweight','dumbbell'], 'beginner', 'Step back, front knee tracks over toes. Bodyweight first.'),
('bird-dog', 'Bird Dog', 'Anti-rotation core', array['core','back'], array['bodyweight'], 'beginner', 'Opposite arm and leg, keep hips level.')
on conflict (slug) do nothing;

-- Replace Day A exercises
with day_a as (
  select d.id from public.plan_template_days d
  join public.plan_templates t on t.id = d.template_id
  where t.slug = 'beginner-3day-fullbody-ab' and d.sort_order = 1
)
delete from public.plan_template_day_exercises e
using day_a
where e.day_id = day_a.id;

with day_a as (
  select d.id from public.plan_template_days d
  join public.plan_templates t on t.id = d.template_id
  where t.slug = 'beginner-3day-fullbody-ab' and d.sort_order = 1
), ex as (select slug, id from public.exercises)
insert into public.plan_template_day_exercises (day_id, exercise_id, sort_order, target_sets, reps_min, reps_max, rest_seconds, notes)
select day_a.id, ex.id, v.ord, v.sets, v.rmin, v.rmax, v.rest, v.notes
from day_a, ex, (values
  ('goblet-squat', 1, 3, 8, 12, 90, 'Start light — leave 2–3 reps in reserve'),
  ('incline-push-up', 2, 3, 6, 12, 60, 'Use a bench/wall if needed'),
  ('dumbbell-row', 3, 3, 8, 12, 75, null),
  ('plank', 4, 3, 20, 40, 45, 'Seconds per set')
) as v(slug, ord, sets, rmin, rmax, rest, notes)
where ex.slug = v.slug;

-- Replace Day B exercises (no intermediate RDL / OHP / cable-only work)
with day_b as (
  select d.id from public.plan_template_days d
  join public.plan_templates t on t.id = d.template_id
  where t.slug = 'beginner-3day-fullbody-ab' and d.sort_order = 2
)
delete from public.plan_template_day_exercises e
using day_b
where e.day_id = day_b.id;

with day_b as (
  select d.id from public.plan_template_days d
  join public.plan_templates t on t.id = d.template_id
  where t.slug = 'beginner-3day-fullbody-ab' and d.sort_order = 2
), ex as (select slug, id from public.exercises)
insert into public.plan_template_day_exercises (day_id, exercise_id, sort_order, target_sets, reps_min, reps_max, rest_seconds, notes)
select day_b.id, ex.id, v.ord, v.sets, v.rmin, v.rmax, v.rest, v.notes
from day_b, ex, (values
  ('glute-bridge', 1, 3, 10, 15, 60, 'Learn the hinge before loaded RDLs'),
  ('dumbbell-shoulder-press', 2, 3, 8, 12, 75, 'Very light dumbbells'),
  ('band-row', 3, 3, 10, 15, 60, null),
  ('reverse-lunge', 4, 2, 8, 10, 60, 'Each leg — bodyweight first')
) as v(slug, ord, sets, rmin, rmax, rest, notes)
where ex.slug = v.slug;

-- Home beginner template
insert into public.plan_templates (slug, name, description, experience_level, goal, days_per_week, session_length_minutes)
values (
  'beginner-home-3day',
  'Beginner Home Bodyweight+',
  'Minimal equipment full-body for home beginners.',
  'beginner', 'general_fitness', 3, 35
) on conflict (slug) do nothing;

with t as (select id from public.plan_templates where slug = 'beginner-home-3day')
insert into public.plan_template_days (template_id, sort_order, label, focus)
select t.id, v.sort_order, v.label, v.focus from t, (values
  (1, 'Legs & push', 'Squat pattern and pressing'),
  (2, 'Hips & pull', 'Posterior chain and rowing')
) as v(sort_order, label, focus)
where not exists (
  select 1 from public.plan_template_days d where d.template_id = t.id
);
