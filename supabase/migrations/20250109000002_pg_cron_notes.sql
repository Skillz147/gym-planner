-- Cron: cron-job.org (not Vercel Cron / pg_cron).
--
-- Reminders (every 5 minutes):
--   POST https://<your-app>/api/cron/reminders
--   Header: x-cron-secret: <CRON_SECRET>
-- Idempotent via notification_deliveries.idempotency_key.
--
-- Weekly diet wake ping (Mondays optional):
--   POST https://<your-app>/api/cron/diet
--   Header: x-cron-secret: <CRON_SECRET>
-- Diet itself is generated on-device (ensureWeeklyDiet) when the ISO week rolls
-- or country/goal changes — the diet cron is an optional wake/health ping.

comment on table public.notification_deliveries is 'Push delivery log; idempotency_key prevents duplicate sends.';
