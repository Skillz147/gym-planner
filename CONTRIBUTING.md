# Contributing

Thanks for helping improve Gym Planner!

1. Fork and clone the repo.
2. Copy `.env.example` to `.env.local` (optional — guest mode needs no env).
3. `npm install` && `npm run dev`
4. `npm run test` && `npm run typecheck` before opening a PR.
5. Supabase changes require a new migration under `supabase/migrations/`.

Please keep guest mode and cloud mode behavior aligned where features overlap.