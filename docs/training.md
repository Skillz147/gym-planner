# Training planner — rules and sources

Programs, Log targets, Gym Mode, Schedule details and coach reminders all come
from `src/lib/training/` and the athlete's own profile and logs — nothing is a
fixed template any more.

| File | What it does |
| --- | --- |
| `types.ts` | Profile options (equipment access, injury areas, focus areas, split preference), program, log and feedback types |
| `library.ts` | ~85 exercises tagged by muscle, movement pattern, equipment, difficulty (1–3), compound/loadable, and injury `avoid` / `friendly` lists |
| `rules.ts` | Split by days, weekly set ranges, rep/rest/RIR doses per goal + level, load jumps, time model, and the coaching rules below |
| `generator.ts` | Deterministic planner (offline / fallback): picks a split, fills each day by movement pattern from the allowed library slice, fits the session length, balances weekly volume, adds focus-area work |
| `progression.ts` | Next-session targets from logs (weight, reps, RPE, gaps), deload detection, rule-based post-session feedback |
| `ai-plan.ts` | Prompt + strict validation for coach-planned programs: the model may only pick ids from the allowed slice; doses are clamped, unsafe/duplicate picks swapped, weak days replaced by curated ones, time and volume re-checked |
| `guidance.ts` | Training + tone rules injected into the trainer chat (`CONTEXT.training`) |
| `store.ts` | Bridges the on-device store: profile → planner input, program → plan, per-day targets, session summaries |
| `buddy-context.ts` | Compact training snapshot for the chat (program, next targets + why, recent sessions, adherence, deload, prefs) |
| `client.ts` | Requests `/api/training/plan` and `/api/training/feedback` and saves results on the device |

`POST /api/training/plan` always returns a valid program: coach-planned when
the AI service answers and passes validation, otherwise the curated program.
The curated program is applied instantly (offline, guest mode); the app then
quietly asks for a coach-planned version and swaps it in. Programs rebuild when
goal, level, days/weekdays, session length, equipment, injuries, focus areas or
split preference change.

`POST /api/training/feedback` rewrites the rule-based session review in the
athlete's coaching tone. The numbers (next targets) always come from the rules.

## Inputs used

Goal, experience, days per week and which weekdays, usual training time,
session length, equipment access (full gym / basic gym / dumbbells / none) plus
confirmed equipment from Gears, injury areas + free-text notes, focus areas
(max 2), split preference, units, body stats, coaching style and accountability.

## Rules

1. **Frequency** — every major muscle ≥2×/week. ≤3 days → full body; 4 → upper/lower; 5 → upper/lower (+ extra day); 6 → push/pull/legs. A preferred split is honoured when it still hits each muscle often enough (ACSM 2026; Schoenfeld 2016).
2. **Volume** — weekly hard sets per major muscle: general/fat-loss beginners 4–10; muscle/strength beginners 6–12, intermediate 10–18, advanced 12–22. ≥10 sets/week drives most hypertrophy (Schoenfeld 2017, 2019; ACSM 2026). Primary muscle counts 1 set, secondary 0.5.
3. **Doses** —
   - Strength: main lifts 3–6 reps (advanced 3–5), 2–3 min rest (≈80%+ 1RM, lifted first in the session).
   - Muscle: 6–10 on compounds, 10–15 on accessories, 1–3 RIR, 60–120 s rest.
   - Fat loss / general: 8–12 and 12–15, 60–90 s rest, plus a conditioning finisher or steps.
   - Beginners: 2–3 sets, simple stable patterns (machines, goblet/box squats), 2–3 RIR.
4. **Effort** — going to failure is optional; most sets stop with 1–3 reps in reserve (Refalo 2022; Helms 2016; Zourdos 2016 RIR-RPE scale).
5. **Double progression** — reach the top of the rep range on every set at RPE ≤9 → add the smallest jump (2.5 kg / 5 lb; dumbbells 2 kg / 5 lb; beginner lower body 5 kg) and restart at the bottom. Within the range → add reps. Grinding sets (RPE ≥9.5) → hold.
6. **Novice linear progression** — beginners add load every session while all sets are completed with good form.
7. **Stalls** — two sessions below the range → reduce ~10% and rebuild; three → suggest a variation swap.
8. **Deloads** — planned every 5 (advanced) or 6 (intermediate) weeks, or when the last three sessions average RPE ≥9.2, or on request: sets ×0.6, load −10%, +2 RIR for a week (Bell 2023 Delphi consensus).
9. **Returning after a break** — >14 days off a lift → −10%; >28 days → −20%.
10. **Warm-up** — 5–10 min light cardio + dynamic mobility, 1–3 ramp-up sets before the first heavy lift (Fradkin 2010).
11. **Injuries** — moves flagged for an injured area are excluded; joint-friendly variations get priority (box squat, floor press, supported rows, landmine press…). Train around pain, never through sharp pain; persistent pain → physio/doctor (OARSI 2019; NICE NG59; Lauersen 2014).
12. **Time** — session time ≈ 8 min warm-up + Σ sets × (reps × 4 s + rest) + 1 min per exercise; volume is trimmed or added to fit the athlete's session length.
13. **Activity floor** — 150–300 min/week moderate activity overall (WHO 2020); fat-loss and general plans add steps/conditioning.

## Feedback after each session

Logging a session (Log or Gym Mode) stores a rule-based review immediately:
PRs by estimated 1RM, hit/missed targets, effort, and "next time" adjustments
from the progression engine. When online, the trainer rewrites it in the
athlete's coaching tone (tough / balanced / supportive). Log shows the latest
review; History shows each session's headline; Schedule and Log show every
exercise's next target with a one-line reason.

## Coach reminders

`src/lib/coach-notifications.ts` builds personal reminders from the program,
schedule, diet targets and logs:

| Reminder | When |
| --- | --- |
| Workout briefing | Briefing time on training days (or 2 h before an early session) — today's title + first lift target |
| Starts in 30 | 30 min before the session |
| Time to leave | Session time − travel minutes (gym athletes, travel ≥10 min) |
| Missed session | +90 min if nothing was logged that day — tone follows coaching style |
| Rest-day tip | 10:00 on rest days — recovery tip, injury care, tomorrow's preview |
| Hydration | 11:00 — daily water target |
| Protein | 15:30 — daily protein target from the diet plan |
| Weekly review | Sunday 18:00 local — sessions done vs planned, highlight |

The athlete picks which ones they get under **Profile → Coach reminders**.
On-device timers (service worker) and server pushes (Web Push via the
Supabase-scheduled `/api/cron/reminders`) use the same ids/tags, so a reminder
never shows twice. The device mirrors a small `profiles.coach_state` snapshot
(prefs, tone, nutrition targets, logged days, weekly stats) and
`scheduled_sessions.title/summary` so the server can send the same messages
when the app is closed. Toggles map onto `notification_preferences` columns.

## Sources

- American College of Sports Medicine. *Resistance training prescription for muscle function, hypertrophy, and physical performance in healthy adults: an overview of reviews.* Med Sci Sports Exerc 2026;58(4):851–872.
- ACSM position stand. *Progression models in resistance training for healthy adults.* Med Sci Sports Exerc 2009;41(3):687–708.
- Schoenfeld BJ, Ogborn D, Krieger JW. *Effects of resistance training frequency on measures of muscle hypertrophy.* Sports Med 2016;46:1689–1697.
- Schoenfeld BJ, Ogborn D, Krieger JW. *Dose-response relationship between weekly resistance training volume and increases in muscle mass.* J Sports Sci 2017;35(11):1073–1082.
- Schoenfeld BJ et al. *Resistance training volume enhances muscle hypertrophy but not strength in trained men.* Med Sci Sports Exerc 2019;51(1):94–103.
- Schoenfeld BJ, Grgic J, Ogborn D, Krieger JW. *Strength and hypertrophy adaptations between low- vs. high-load resistance training.* J Strength Cond Res 2017;31(12):3508–3523.
- Refalo MC et al. *Influence of resistance training proximity-to-failure on skeletal muscle hypertrophy: a systematic review with meta-analysis.* Sports Med 2023;53:649–665 (online 2022).
- Helms ER et al. *Application of the repetitions in reserve-based rating of perceived exertion scale for resistance training.* Strength Cond J 2016;38(4):42–49.
- Zourdos MC et al. *Novel resistance training-specific RPE scale measuring repetitions in reserve.* J Strength Cond Res 2016;30(1):267–275.
- Bell L et al. *Deloading practices in strength and physique sports: a cross-sectional survey / Delphi consensus.* Sports Med Open 2023;9:87.
- Haff GG, Triplett NT (eds). *Essentials of Strength Training and Conditioning*, NSCA, 4th ed. (2-for-2 rule, rest intervals, exercise order).
- Fradkin AJ, Zazryn TR, Smoliga JM. *Effects of warming-up on physical performance: a systematic review with meta-analysis.* J Strength Cond Res 2010;24(1):140–148.
- Lauersen JB, Bertelsen DM, Andersen LB. *The effectiveness of exercise interventions to prevent sports injuries.* Br J Sports Med 2014;48:871–877.
- Bannuru RR et al. *OARSI guidelines for the non-surgical management of knee, hip, and polyarticular osteoarthritis.* Osteoarthritis Cartilage 2019;27:1578–1589.
- NICE NG59. *Low back pain and sciatica in over 16s: assessment and management* (exercise as first-line care).
- WHO. *Guidelines on physical activity and sedentary behaviour.* 2020.

General fitness guidance, not medical advice.

## Train now (on-demand sessions)

| Piece | Where |
| --- | --- |
| Rules builder, AI prompt/validation, fatigue check, chat intent | `src/lib/training/quick-session.ts` |
| API (AI → validate → rules fallback) | `POST /api/training/session` |
| Picker sheet + Home/Schedule card | `src/components/train-now-sheet.tsx` |
| Gym Mode target | `quickSessionTarget()` in `src/lib/session-workout.ts` |
| Easing the next planned session | `extraSessionAdjustment()` in `src/lib/training/store.ts` |

- Focus chips (chest, shoulders, back, arms, legs, glutes, core, full body; max 3) map to movement slots: mains first, then secondary compounds, then isolation, round-robin across the chosen areas.
- Equipment/location default to the profile; picking a different place ignores the saved gym inventory for that session.
- Time fit uses the same estimate as programs. With a partner, each rest is at least the partner's working set (alternating sets).
- Targets come from the progression engine (last weights/reps per exercise), so known lifts start at the athlete's real loads.
- Fatigue: focus muscles with ≥3 hard sets in the last 48 h are flagged; those lifts get one fewer set and +1 RIR, but the session is still built.
- AI replies must use library ids, are swapped for safe alternatives when equipment/injury rules fail, must cover every requested area (topped up from the rules session) and be mostly on target, else the rules session is used. The device also falls back to the rules builder offline.
- Logged as an extra session (`workout.extra`): feeds progression, adherence, history and the coach review. A planned session within 48 h that hits the same primary muscles (≥3 sets) is eased — one fewer set and +1 RIR on those lifts — with the reason shown in Log, Schedule and Gym Mode.
