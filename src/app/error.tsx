"use client";

import { useEffect } from "react";
import Link from "next/link";
import { SystemPage } from "@/components/system-page";

export default function Error({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest =
    error instanceof Error && "digest" in error
      ? String((error as Error & { digest?: string }).digest ?? "")
      : "";

  return (
    <div className="flex flex-1 flex-col">
      <SystemPage
        eyebrow="Error"
        title="Something went wrong"
        body="This screen hit a snag. Try again — if it keeps happening, head home and reopen your plan."
      >
        <button
          type="button"
          onClick={() => retry()}
          className="inline-flex items-center justify-center rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
        >
          Try again
        </button>
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-2xl border border-border px-5 py-3 text-sm font-medium text-muted-foreground"
        >
          Back home
        </Link>
      </SystemPage>
      {digest ? (
        <p className="pb-[calc(env(safe-area-inset-bottom,0px)+1rem)] text-center text-[11px] text-muted-foreground/80">
          Ref {digest}
        </p>
      ) : null}
    </div>
  );
}
