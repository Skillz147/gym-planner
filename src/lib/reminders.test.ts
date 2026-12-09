import { describe, expect, it } from "vitest";
import { dueRemindersForSession } from "./reminders";

const base = {
  id: "sess-1",
  user_id: "user-1",
  scheduled_at: "2025-01-06T05:00:00.000Z",
  status: "planned",
  travel_minutes: 20,
};

describe("dueRemindersForSession", () => {
  it("returns gym_in_30 when now is 29 min before", () => {
    const now = new Date("2025-01-06T04:31:00.000Z");
    const due = dueRemindersForSession(base, now, 5);
    expect(due.map((d) => d.kind)).toContain("gym_in_30");
  });

  it("returns time_to_leave based on travel minutes", () => {
    const now = new Date("2025-01-06T04:41:00.000Z"); // 19 min before start
    const due = dueRemindersForSession(base, now, 5);
    expect(due.map((d) => d.kind)).toContain("time_to_leave");
  });

  it("skips completed sessions", () => {
    const now = new Date("2025-01-06T04:31:00.000Z");
    const due = dueRemindersForSession({ ...base, status: "completed" }, now, 5);
    expect(due).toHaveLength(0);
  });
});