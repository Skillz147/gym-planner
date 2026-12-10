import { connection, NextResponse } from "next/server";
import { serverBuildId } from "@/lib/app-build";

/** Lightweight deploy fingerprint — clients poll this to offer an in-app reload. */
export async function GET() {
  await connection();
  return NextResponse.json(
    { buildId: serverBuildId() },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    },
  );
}
