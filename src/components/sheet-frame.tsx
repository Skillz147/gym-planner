"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

/** Full-viewport sheet shell — portaled to body so bottom sticks to the screen. */
export function SheetFrame({
  open,
  onClose,
  children,
  panelClassName,
  zIndex,
  closeLabel = "Close",
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  panelClassName?: string;
  zIndex?: number;
  closeLabel?: string;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!open || !mounted) return null;

  return createPortal(
    <div
      className="gp-sheet-root"
      style={zIndex != null ? { zIndex } : undefined}
    >
      <button
        type="button"
        className="gp-sheet-backdrop"
        aria-label={closeLabel}
        onClick={onClose}
      />
      <section className={cn("gp-sheet-panel", panelClassName)}>
        {children}
      </section>
    </div>,
    document.body,
  );
}
