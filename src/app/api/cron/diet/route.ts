import { NextResponse } from "next/server";
import { getServerEnv } from "@/lib/env.server";

/**
 * Weekly diet roll trigger.
 * Client already auto-ensures diet on app open / schedule sync via ensureWeeklyDiet.
 * Hit this endpoint from an external cron (Monday) if you want a wake signal —
 * guests refresh locally; signed-in devices pick it up next open.
 *
 * Example (cron-job.org):
 *   POST https://<app>/api/cron/diet
 *   Header: x-cron-secret: <CRON_SECRET>
 */
export async function POST(request: Request) {
  const env = getServerEnv();
  const header = request.headers.get("x-cron-secret");
  if (!env.CRON_SECRET || header !== env.CRON_SECRET) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  return NextResponse.json({
    ok: true,
    note: "Weekly diet rolls on-device via ensureWeeklyDiet (ISO week key). Open the app or diet sheet to materialize.",
    at: new Date().toISOString(),
  });
}
