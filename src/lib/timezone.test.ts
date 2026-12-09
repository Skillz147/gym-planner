import { describe, expect, it } from "vitest";
import {
  formatTime12h,
  idempotencyKey,
  localDateTimeToUtc,
  nextWeeklyOccurrenceUtc,
  reminderFireAt,
  REMINDER_OFFSETS,
} from "./timezone";

describe("formatTime12h", () => {
  it("formats morning, noon, afternoon, evening", () => {
    expect(formatTime12h("06:30")).toBe("6:30 AM");
    expect(formatTime12h("12:00")).toBe("12:00 PM");
    expect(formatTime12h("18:00")).toBe("6:00 PM");
    expect(formatTime12h("20:00")).toBe("8:00 PM");
    expect(formatTime12h("00:00")).toBe("12:00 AM");
  });
});

describe("nextWeeklyOccurrenceUtc", () => {
  it("finds next Monday 06:00 WAT from Sunday", () => {
    const from = new Date("2025-01-05T12:00:00.000Z"); // Sunday noon UTC
    const next = nextWeeklyOccurrenceUtc(
      { dayOfWeek: 1, timeLocal: "06:00" },
      "Africa/Lagos",
      from,
    );
    expect(next.toISOString()).toBe("2025-01-06T05:00:00.000Z"); // 06:00 WAT = UTC+1
  });

  it("rolls to following week if same day time passed", () => {
    const from = new Date("2025-01-06T06:30:00.000Z"); // Monday 07:30 WAT
    const next = nextWeeklyOccurrenceUtc(
      { dayOfWeek: 1, timeLocal: "06:00" },
      "Africa/Lagos",
      from,
    );
    expect(next.toISOString()).toBe("2025-01-13T05:00:00.000Z");
  });
});

describe("localDateTimeToUtc", () => {
  it("converts Lagos local to UTC", () => {
    const utc = localDateTimeToUtc("2025-03-01", "18:30", "Africa/Lagos");
    expect(utc.toISOString()).toBe("2025-03-01T17:30:00.000Z");
  });

  it("handles US Pacific", () => {
    const utc = localDateTimeToUtc("2025-07-04", "09:00", "America/Los_Angeles");
    expect(utc.toISOString()).toBe("2025-07-04T16:00:00.000Z");
  });
});

describe("reminders", () => {
  it("fires 30 min before session", () => {
    const start = new Date("2025-01-06T05:00:00.000Z");
    const fire = reminderFireAt(start, "gym_in_30");
    expect(fire.toISOString()).toBe("2025-01-06T04:30:00.000Z");
    expect(REMINDER_OFFSETS.gym_in_30).toBe(30);
  });

  it("builds stable idempotency keys", () => {
    const key = idempotencyKey("u1", "gym_in_30", "s1", "2025-01-06T04:30:00.000Z");
    expect(key).toBe("u1:gym_in_30:s1:2025-01-06T04:30:00.000Z");
  });
});