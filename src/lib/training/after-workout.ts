"use client";

/** Background follow-ups after a session is logged (review + reminders). */
export async function afterWorkoutLogged(workoutId: string): Promise<void> {
  const [{ requestSessionFeedback }, { enableOnDeviceReminders }] = await Promise.all([
    import("./client"),
    import("@/lib/buddy-client"),
  ]);
  await Promise.allSettled([requestSessionFeedback(workoutId), enableOnDeviceReminders()]);
}
