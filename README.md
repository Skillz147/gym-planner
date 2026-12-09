<p align="center">
  <img src="public/brand/app-icon.svg" alt="Gym Planner app icon" width="120" height="120" />
</p>

<h1 align="center">Gym Planner</h1>

<p align="center">
  <img src="public/icons/og.png" alt="Gym Planner — plan workouts, show up on time" width="600" />
</p>

Open-source Progressive Web App by [Skillz147](https://github.com/Skillz147) to plan workouts, show up on time, and train with a local AI gym buddy.

Brand assets live in `public/brand/` (vector mark, app icon, OG art). Regenerate PNG / PWA icons with `npm run generate:icons`.

**Works with zero configuration** in **guest mode** (IndexedDB on your device). Add environment variables when you are ready for Supabase accounts, server Web Push, and Ollama Cloud AI.

## Features

- Email/password and magic-link auth via Supabase (when configured)
- Step-by-step onboarding → plan from database templates (guest uses seeded library in `src/data/seed-library.ts`)
- Schedules, rest days, one-off sessions, workout logging with progression hints
- Timezone-aware scheduling (default `Africa/Lagos`, per-user IANA, UTC in storage)
- Installable PWA with offline shell; iOS Add-to-Home-Screen guidance
- Web Push (VAPID) with idempotent cron dispatch **or** guest local notifications via service worker
- AI gym buddy via **Ollama Cloud** (default `https://ollama.com` + `OLLAMA_API_KEY`) or self-hosted Ollama
- Equipment snap (vision) + manual inventory; photos in Supabase Storage or locally as data URLs

## Architecture

```mermaid
flowchart TB
  subgraph client [Browser PWA]
    UI[Next.js App Router]
    IDB[(IndexedDB Guest)]
    SW[Service Worker]
    UI --> IDB
    UI --> SW
  end
  subgraph optional [Optional Cloud]
    SB[(Supabase Postgres + Auth + Storage)]
    EF[Edge Function send-reminders]
    OL[Ollama Cloud / Self-hosted]
  end
  UI -->|when configured| SB
  EF -->|POST /api/cron/reminders| UI
  UI --> OL
  CRON[pg_cron or cron-job.org] --> EF
```

## Quick start (guest mode)

```bash
git clone <your-fork>
cd gym-planner
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) — no `.env` required.

Verify builds:

```bash
chmod +x scripts/verify-build.sh
./scripts/verify-build.sh
```

## Self-hosting (full cloud stack)

### 1. Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. `supabase link` && `supabase db push` (applies `supabase/migrations/*`).
3. Enable Email auth (password + magic link).
4. Set env: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`.

### 2. Ollama (default: Cloud)

1. Create an API key at [ollama.com/settings/keys](https://ollama.com/settings/keys).
2. Set:
   - `OLLAMA_BASE_URL=https://ollama.com` (default if omitted)
   - `OLLAMA_API_KEY=<your-key>`
   - `OLLAMA_MODEL` / `OLLAMA_VISION_MODEL` (see `.env.example`)
3. Optional persona: `ollama create gym-buddy -f ollama/Modelfile`

Self-hosted: `OLLAMA_BASE_URL=http://127.0.0.1:11434` and pull models locally (`ollama pull llama3.2`).

### 3. Web Push (VAPID)

```bash
npx web-push generate-vapid-keys
```

Set `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT=mailto:you@example.com`.

### 4. Reminders cron (choose one)

**Option A — Supabase `pg_cron`** (see commented SQL in `supabase/migrations/20250109000002_pg_cron_notes.sql`): schedule HTTP POST to Edge Function `send-reminders` every 5 minutes with `x-cron-secret`.

**Option B — [cron-job.org](https://cron-job.org)** (or similar):

```http
POST https://YOUR_APP_URL/api/cron/reminders
x-cron-secret: YOUR_CRON_SECRET
```

Set `CRON_SECRET` on the app and pass the same value in the header. Dispatch is **idempotent** via `notification_deliveries.idempotency_key`.

Do **not** use Vercel Cron for this project.

### 5. Deploy app

Set `NEXT_PUBLIC_APP_URL` to your public URL. Deploy Next.js to any Node host (or Cursor publish). Missing secrets show in-app **not configured** states; guest mode still works.

### 6. Migrate guest → account

Sign in under **Settings** after Supabase is configured; local IndexedDB data copies into your user via RLS-protected tables.

## Environment reference

See `.env.example` and `src/lib/env.public.ts` (`REQUIRED_ENV_DOCS`).

| Variable | Required for | Notes |
|----------|----------------|-------|
| `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Accounts/sync | Omit for guest-only |
| `SUPABASE_SECRET_KEY` | Server reminders | Never expose to client |
| `OLLAMA_API_KEY` | Ollama Cloud AI | Bearer to `ollama.com` |
| `OLLAMA_BASE_URL` | AI endpoint | Defaults to `https://ollama.com` |
| VAPID_* | Server Web Push | Guest uses SW local notifications |
| `CRON_SECRET` | Scheduled push | Secures cron endpoint |

## Scripts

- `npm run dev` — development
- `npm run build` / `start` — production
- `npm run test` — timezone & reminder unit tests
- `npm run typecheck`

## License

MIT — see [LICENSE](LICENSE).