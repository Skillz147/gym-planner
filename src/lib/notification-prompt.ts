/** Soft notification opt-in: once per visit until granted. Never spam same visit. */

const VISIT_PROMPTED_KEY = "gym-planner-notif-prompted-visit";
const DECLINED_COUNT_KEY = "gym-planner-notif-declined-count";

export function notificationPermission(): NotificationPermission | "unsupported" {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return Notification.permission;
}

export function shouldShowNotificationPrompt(): boolean {
  const perm = notificationPermission();
  if (perm === "unsupported" || perm === "granted") return false;
  try {
    if (sessionStorage.getItem(VISIT_PROMPTED_KEY) === "1") return false;
  } catch {
    /* private mode */
  }
  return true;
}

export function markNotificationPromptShownThisVisit() {
  try {
    sessionStorage.setItem(VISIT_PROMPTED_KEY, "1");
  } catch {
    /* ignore */
  }
}

export function recordNotificationDeclined() {
  markNotificationPromptShownThisVisit();
  try {
    const n = Number(localStorage.getItem(DECLINED_COUNT_KEY) || "0") + 1;
    localStorage.setItem(DECLINED_COUNT_KEY, String(n));
  } catch {
    /* ignore */
  }
}

export function notificationPromptCopy(): { title: string; body: string } {
  let declines = 0;
  try {
    declines = Number(localStorage.getItem(DECLINED_COUNT_KEY) || "0");
  } catch {
    declines = 0;
  }
  if (declines >= 2) {
    return {
      title: "Stay on the plan",
      body: "Allow alerts for meals, gym times, check-ins, and streak protection — the system that keeps you growing.",
    };
  }
  if (declines === 1) {
    return {
      title: "Quick reminder setup",
      body: "Enable notifications for time-to-eat, session leave-now, and daily check-ins. Change anytime in system settings.",
    };
  }
  return {
    title: "Turn on growth alerts?",
    body: "Meal times from your weekly diet, gym reminders, leave-now, check-ins, and streak nudges — all automatic.",
  };
}