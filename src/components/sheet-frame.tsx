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

  // Chat / sheet focus can resize the visual viewport on iOS and leave the
  // fixed tab bar permanently shifted. Lock scroll while open and clean up
  // focus + scroll when the sheet closes.
  useEffect(() => {
    if (!open || !mounted) return;

    const { body, documentElement } = document;
    const prevBodyOverflow = body.style.overflow;
    const prevHtmlOverflow = documentElement.style.overflow;
    body.style.overflow = "hidden";
    documentElement.style.overflow = "hidden";

    return () => {
      body.style.overflow = prevBodyOverflow;
      documentElement.style.overflow = prevHtmlOverflow;
      const active = document.activeElement;
      if (active instanceof HTMLElement) active.blur();
      window.scrollTo(0, 0);
    };
  }, [open, mounted]);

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
