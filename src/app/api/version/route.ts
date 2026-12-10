import { NextResponse } from "next/server";
import { serverBuildId } from "@/lib/app-build";

export const dynamic = "force-dynamic";

/** Lightweight deploy fingerprint — clients poll this to offer an in-app reload. */
export async function GET() {
  return NextResponse.json(
    { buildId: serverBuildId() },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    },
  );
}
