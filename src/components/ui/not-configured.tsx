import { Info } from "lucide-react";
import { cn } from "@/lib/utils";

export function NotConfigured({
  title,
  description,
  className,
}: {
  title: string;
  description: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 text-sm text-amber-950 dark:text-amber-100",
        className,
      )}
    >
      <div className="flex gap-3">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
        <div>
          <p className="font-semibold">{title}</p>
          <p className="mt-1 text-amber-900/80 dark:text-amber-100/80">{description}</p>
        </div>
      </div>
    </div>
  );
}