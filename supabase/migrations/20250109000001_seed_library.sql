-- Seed exercise library & plan templates

insert into public.exercises (slug, name, description, muscle_groups, equipment_tags, difficulty, instructions) values
('barbell-squat', 'Barbell Back Squat', 'Compound lower-body strength', array['quads','glutes','core'], array['barbell','rack'], 'intermediate', 'Brace core, sit between hips, depth to parallel or below if mobile.'),
('goblet-squat', 'Goblet Squat', 'Beginner-friendly squat pattern', array['quads','glutes'], array['dumbbell','kettlebell'], 'beginner', 'Hold weight at chest, elbows inside knees.'),
('romanian-deadlift', 'Romanian Deadlift', 'Hip hinge for hamstrings/glutes', array['hamstrings','glutes','back'], array['barbell','dumbbell'], 'intermediate', 'Soft knees, push hips back, bar stays close.'),
('conventional-deadlift', 'Conventional Deadlift', 'Full posterior chain lift', array['hamstrings','glutes','back'], array['barbell'], 'advanced', 'Wedge hips, neutral spine, drive through floor.'),
('bench-press', 'Barbell Bench Press', 'Horizontal press', array['chest','triceps','shoulders'], array['barbell','bench'], 'intermediate', 'Retract scapula, feet planted, control eccentric.'),
('push-up', 'Push-up', 'Bodyweight horizontal press', array['chest','triceps','core'], array['bodyweight'], 'beginner', 'Plank position, full range at chest.'),
('overhead-press', 'Overhead Press', 'Vertical press', array['shoulders','triceps'], array['barbell','dumbbell'], 'intermediate', 'Ribs down, press straight up.'),
('dumbbell-row', 'Single-Arm Dumbbell Row', 'Unilateral back work', array['back','biceps'], array['dumbbell','bench'], 'beginner', 'Flat back, pull elbow to hip.'),
('barbell-row', 'Barbell Row', 'Horizontal pull', array['back','biceps'], array['barbell'], 'intermediate', 'Hinge, pull to lower ribs.'),
('pull-up', 'Pull-up / Assisted Pull-up', 'Vertical pull', array['back','biceps'], array['pullup_bar','bodyweight'], 'advanced', 'Full hang, chest to bar if possible.'),
('lat-pulldown', 'Lat Pulldown', 'Machine vertical pull', array['back','biceps'], array['cable_machine'], 'beginner', 'Lean slight, pull to upper chest.'),
('leg-press', 'Leg Press', 'Machine quad focus', array['quads','glutes'], array['leg_press'], 'beginner', 'Feet shoulder width, no low-back lift.'),
('leg-curl', 'Leg Curl', 'Hamstring isolation', array['hamstrings'], array['leg_curl'], 'beginner', 'Control tempo, avoid hip rise.'),
('plank', 'Plank', 'Anti-extension core', array['core'], array['bodyweight'], 'beginner', 'Ribs down, glutes on, breathe.'),
('cable-fly', 'Cable Fly', 'Chest isolation', array['chest'], array['cable_machine'], 'beginner', 'Soft elbow bend, squeeze at midline.'),
('dumbbell-lunge', 'Walking Lunge', 'Unilateral legs', array['quads','glutes'], array['dumbbell','bodyweight'], 'beginner', 'Long stride, knee tracks over toes.'),
('hip-thrust', 'Hip Thrust', 'Glute focus', array['glutes'], array['barbell','bench'], 'intermediate', 'Chin tucked, full hip extension.'),
('face-pull', 'Face Pull', 'Rear delts / upper back', array['shoulders','back'], array['cable_machine'], 'beginner', 'External rotate at end range.'),
('triceps-pushdown', 'Triceps Pushdown', 'Triceps isolation', array['triceps'], array['cable_machine'], 'beginner', 'Elbows pinned, full extension.'),
('biceps-curl', 'Dumbbell Curl', 'Biceps', array['biceps'], array['dumbbell'], 'beginner', 'No swing, supinate at top.')
on conflict (slug) do nothing;

-- Beginner 3-day full-body A/B/C (general fitness)
insert into public.plan_templates (slug, name, description, experience_level, goal, days_per_week, session_length_minutes)
values (
  'beginner-3day-fullbody-ab',
  'Beginner 3-Day Full Body (A/B)',
  'Alternate two full-body days with progressive overload. Rest at least one day between sessions.',
  'beginner', 'general_fitness', 3, 45
) on conflict (slug) do nothing;

with t as (select id from public.plan_templates where slug = 'beginner-3day-fullbody-ab')
insert into public.plan_template_days (template_id, sort_order, label, focus)
select t.id, v.sort_order, v.label, v.focus from t, (values
  (1, 'Workout A', 'Full body — squat pattern & push'),
  (2, 'Workout B', 'Full body — hinge & pull')
) as v(sort_order, label, focus)
on conflict do nothing;

-- Day A exercises
with day_a as (
  select d.id from public.plan_template_days d
  join public.plan_templates t on t.id = d.template_id
  where t.slug = 'beginner-3day-fullbody-ab' and d.label = 'Workout A'
), ex as (select slug, id from public.exercises)
insert into public.plan_template_day_exercises (day_id, exercise_id, sort_order, target_sets, reps_min, reps_max, rest_seconds, notes)
select day_a.id, ex.id, v.ord, v.sets, v.rmin, v.rmax, v.rest, v.notes
from day_a, ex, (values
  ('goblet-squat', 1, 3, 8, 12, 90, 'Leave 1–2 reps in reserve'),
  ('push-up', 2, 3, 6, 12, 60, 'Incline if needed'),
  ('dumbbell-row', 3, 3, 8, 12, 90, null),
  ('plank', 4, 3, 30, 45, 45, 'Seconds per set')
) as v(slug, ord, sets, rmin, rmax, rest, notes)
where ex.slug = v.slug
on conflict do nothing;

with day_b as (
  select d.id from public.plan_template_days d
  join public.plan_templates t on t.id = d.template_id
  where t.slug = 'beginner-3day-fullbody-ab' and d.label = 'Workout B'
), ex as (select slug, id from public.exercises)
insert into public.plan_template_day_exercises (day_id, exercise_id, sort_order, target_sets, reps_min, reps_max, rest_seconds, notes)
select day_b.id, ex.id, v.ord, v.sets, v.rmin, v.rmax, v.rest, v.notes
from day_b, ex, (values
  ('romanian-deadlift', 1, 3, 8, 10, 120, 'Dumbbells OK'),
  ('overhead-press', 2, 3, 8, 10, 90, 'Seated if needed'),
  ('lat-pulldown', 3, 3, 10, 12, 90, null),
  ('dumbbell-lunge', 4, 2, 10, 12, 60, 'Each leg')
) as v(slug, ord, sets, rmin, rmax, rest, notes)
where ex.slug = v.slug
on conflict do nothing;

-- Intermediate 4-day upper/lower
insert into public.plan_templates (slug, name, description, experience_level, goal, days_per_week, session_length_minutes)
values (
  'intermediate-4day-upper-lower',
  'Intermediate 4-Day Upper/Lower',
  'Upper/lower split with strength focus and manageable volume.',
  'intermediate', 'muscle', 4, 60
) on conflict (slug) do nothing;

with t as (select id from public.plan_templates where slug = 'intermediate-4day-upper-lower')
insert into public.plan_template_days (template_id, sort_order, label, focus)
select t.id, v.sort_order, v.label, v.focus from t, (values
  (1, 'Upper A', 'Horizontal push/pull'),
  (2, 'Lower A', 'Squat emphasis'),
  (3, 'Upper B', 'Vertical push/pull'),
  (4, 'Lower B', 'Hinge emphasis')
) as v(sort_order, label, focus);

-- Strength 3-day
insert into public.plan_templates (slug, name, description, experience_level, goal, days_per_week, session_length_minutes)
values (
  'strength-3day-531-lite',
  'Strength 3-Day (Squat / Press / Deadlift)',
  'Main lift + accessories, add weight when all sets hit top of rep range.',
  'intermediate', 'strength', 3, 75
) on conflict (slug) do nothing;