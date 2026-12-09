import { NextResponse } from "next/server";
import { getServerEnv } from "@/lib/env.server";
import { dispatchDueReminders } from "@/lib/reminders-dispatch";

export async function POST(request: Request) {
  const secret = request.headers.get("x-cron-secret");
  const env = getServerEnv();
  if (!env.CRON_SECRET || secret !== env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const result = await dispatchDueReminders(new Date());
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "dispatch failed" },
      { status: 500 },
    );
  }
}