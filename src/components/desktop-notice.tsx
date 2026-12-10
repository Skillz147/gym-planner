"use client";

import { Smartphone } from "lucide-react";

export function DesktopNotice() {
  return (
    <aside className="gp-desktop-notice" role="note">
      <Smartphone className="gp-desktop-notice__icon" aria-hidden />
      <div className="gp-desktop-notice__copy">
        <p className="gp-desktop-notice__title">Built for your phone</p>
        <p className="gp-desktop-notice__body">
          Gym Planner is a mobile workout app. This desktop view works, but the
          full experience — Gym Mode, wake lock, and check-ins — is best on
          mobile or as a home-screen PWA.
        </p>
      </div>
    </aside>
  );
}
