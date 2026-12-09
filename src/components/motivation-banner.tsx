"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { gymHeroImage } from "@/lib/imagery";
import { dailyMotivation, type MotivationContext } from "@/lib/motivation";
import { readBuddyMotivation } from "@/lib/buddy-client";

export function MotivationBanner({ context }: { context: MotivationContext }) {
  const fallback = dailyMotivation(context);
  const [line, setLine] = useState(fallback);

  useEffect(() => {
    const fromBuddy = readBuddyMotivation();
    if (fromBuddy) {
      setLine({ title: fromBuddy.title, body: fromBuddy.body });
      return;
    }
    setLine(dailyMotivation(context));
  }, [context]);

  return (
    <section className="relative overflow-hidden rounded-3xl border border-border">
      <div className="absolute inset-0">
        <Image
          src={gymHeroImage.src}
          alt=""
          fill
          className="object-cover object-[center_35%] opacity-40 dark:opacity-30"
          sizes="512px"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-background via-background/85 to-primary/10" />
      </div>
      <div className="relative flex gap-3 p-5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary">
          <Sparkles className="h-5 w-5" aria-hidden />
        </div>
        <div className="min-w-0 space-y-1">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-primary">
            Trainer tip
          </p>
          <p className="font-display text-lg font-semibold leading-tight tracking-tight">
            {line.title}
          </p>
          <p className="text-sm leading-relaxed text-muted-foreground">{line.body}</p>
        </div>
      </div>
    </section>
  );
}