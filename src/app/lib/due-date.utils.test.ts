import { TZDate } from "@date-fns/tz";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  formatDueDate,
  getIsDueDateOverdue,
  getZonedDueDate,
} from "./due-date.utils";

// 2026-06-15 08:00 in New York (EDT, UTC-4).
const NOW = new Date("2026-06-15T12:00:00.000Z");

// TZDate#toISOString renders the zone's offset, so normalize to a UTC string.
const toUTC = (date: Date) => new Date(date.getTime()).toISOString();

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("getZonedDueDate", () => {
  it("returns a TZDate in the due date's time zone", () => {
    const result = getZonedDueDate({
      date: "2026-03-15",
      time: null,
      timeZone: "Asia/Tokyo",
    });

    expect(result).toBeInstanceOf(TZDate);
    expect((result as TZDate).timeZone).toBe("Asia/Tokyo");
  });

  it("resolves a date-only due date to midnight in its time zone", () => {
    const result = getZonedDueDate({
      date: "2026-01-15",
      time: null,
      timeZone: "America/New_York",
    });

    expect(toUTC(result)).toBe("2026-01-15T05:00:00.000Z");
    expect(result.getHours()).toBe(0);
    expect(result.getMinutes()).toBe(0);
  });

  it("treats an omitted time the same as a null time", () => {
    const withNull = getZonedDueDate({
      date: "2026-01-15",
      time: null,
      timeZone: "America/New_York",
    });
    const withUndefined = getZonedDueDate({
      date: "2026-01-15",
      timeZone: "America/New_York",
    });

    expect(withUndefined.getTime()).toBe(withNull.getTime());
  });

  it.each([
    { time: "09:30:00", label: "HH:mm:ss" },
    { time: "09:30", label: "HH:mm" },
  ])("combines the date with a $label time", ({ time }) => {
    const result = getZonedDueDate({
      date: "2024-01-01",
      time,
      timeZone: "America/New_York",
    });

    expect(toUTC(result)).toBe("2024-01-01T14:30:00.000Z");
    expect(result.getHours()).toBe(9);
    expect(result.getMinutes()).toBe(30);
  });

  it("interprets the same wall-clock time differently per time zone", () => {
    const tokyo = getZonedDueDate({
      date: "2024-01-01",
      time: "09:30",
      timeZone: "Asia/Tokyo",
    });
    const newYork = getZonedDueDate({
      date: "2024-01-01",
      time: "09:30",
      timeZone: "America/New_York",
    });

    expect(toUTC(tokyo)).toBe("2024-01-01T00:30:00.000Z");
    expect(toUTC(newYork)).toBe("2024-01-01T14:30:00.000Z");
  });

  it("accounts for daylight saving time", () => {
    const winter = getZonedDueDate({
      date: "2026-01-01",
      time: null,
      timeZone: "America/New_York",
    });
    const summer = getZonedDueDate({
      date: "2026-07-01",
      time: null,
      timeZone: "America/New_York",
    });

    expect(toUTC(winter)).toBe("2026-01-01T05:00:00.000Z");
    expect(toUTC(summer)).toBe("2026-07-01T04:00:00.000Z");
  });
});

describe("formatDueDate", () => {
  const tz = "America/New_York";

  it("omits the year and time for a midnight date in the current year", () => {
    expect(formatDueDate(new TZDate(2026, 2, 15, tz))).toBe("Mar 15");
  });

  it("includes the year for a date in a different year", () => {
    expect(formatDueDate(new TZDate(2025, 2, 15, tz))).toBe("Mar 15, 2025");
    expect(formatDueDate(new TZDate(2027, 0, 1, tz))).toBe("Jan 1, 2027");
  });

  it("includes the time when it isn't midnight", () => {
    expect(formatDueDate(new TZDate(2026, 2, 15, 9, 30, tz))).toBe(
      "Mar 15 9:30 AM",
    );
    expect(formatDueDate(new TZDate(2026, 2, 15, 14, 5, tz))).toBe(
      "Mar 15 2:05 PM",
    );
  });

  it("includes the time when only the minutes are non-zero", () => {
    expect(formatDueDate(new TZDate(2026, 2, 15, 0, 30, tz))).toBe(
      "Mar 15 12:30 AM",
    );
  });

  it("includes the time when only the hours are non-zero", () => {
    expect(formatDueDate(new TZDate(2026, 2, 15, 12, 0, tz))).toBe(
      "Mar 15 12:00 PM",
    );
  });

  it("includes both the year and time when applicable", () => {
    expect(formatDueDate(new TZDate(2024, 0, 1, 9, 30, tz))).toBe(
      "Jan 1, 2024 9:30 AM",
    );
  });

  it("formats using the zoned date's own time zone", () => {
    const instant = new Date("2026-03-15T00:30:00.000Z");

    expect(formatDueDate(new TZDate(instant, "Asia/Tokyo"))).toBe(
      "Mar 15 9:30 AM",
    );
    expect(formatDueDate(new TZDate(instant, "America/New_York"))).toBe(
      "Mar 14 8:30 PM",
    );
  });

  it("determines the current year in the zoned date's time zone", () => {
    // Already 2026-01-01 00:30 in Kiritimati (UTC+14), but still 2025
    // in nearly every other time zone.
    vi.setSystemTime(new Date("2025-12-31T10:30:00.000Z"));
    expect(formatDueDate(new TZDate(2026, 0, 2, "Pacific/Kiritimati"))).toBe(
      "Jan 2",
    );
    expect(formatDueDate(new TZDate(2025, 11, 31, "Pacific/Kiritimati"))).toBe(
      "Dec 31, 2025",
    );

    // Still 2025-12-31 23:30 in Pago Pago (UTC-11), but already 2026
    // in nearly every other time zone.
    vi.setSystemTime(new Date("2026-01-01T10:30:00.000Z"));
    expect(formatDueDate(new TZDate(2025, 11, 31, "Pacific/Pago_Pago"))).toBe(
      "Dec 31",
    );
    expect(formatDueDate(new TZDate(2026, 0, 1, "Pacific/Pago_Pago"))).toBe(
      "Jan 1, 2026",
    );
  });

  it("formats the output of getZonedDueDate", () => {
    expect(
      formatDueDate(
        getZonedDueDate({ date: "2026-12-25", time: null, timeZone: tz }),
      ),
    ).toBe("Dec 25");
    expect(
      formatDueDate(
        getZonedDueDate({ date: "2025-12-25", time: "18:45:00", timeZone: tz }),
      ),
    ).toBe("Dec 25, 2025 6:45 PM");
  });
});

describe("getIsDueDateOverdue", () => {
  const timeZone = "America/New_York";

  describe("without a time", () => {
    it("is not overdue on the due date itself", () => {
      expect(
        getIsDueDateOverdue({ date: "2026-06-15", time: null, timeZone }),
      ).toBe(false);
    });

    it("is overdue once the due date has passed", () => {
      expect(
        getIsDueDateOverdue({ date: "2026-06-14", time: null, timeZone }),
      ).toBe(true);
    });

    it("is not overdue for a future date", () => {
      expect(
        getIsDueDateOverdue({ date: "2026-06-16", time: null, timeZone }),
      ).toBe(false);
    });

    it("becomes overdue only after the end of the day in its time zone", () => {
      const dueDate = { date: "2026-06-15", time: null, timeZone };

      vi.setSystemTime(new Date("2026-06-16T03:59:59.999Z"));
      expect(getIsDueDateOverdue(dueDate)).toBe(false);

      vi.setSystemTime(new Date("2026-06-16T04:00:00.000Z"));
      expect(getIsDueDateOverdue(dueDate)).toBe(true);
    });

    it("uses the due date's time zone to determine the end of the day", () => {
      // At NOW it's already 2026-06-16 02:00 in Kiritimati (UTC+14),
      // but still 2026-06-15 21:00 in Tokyo (UTC+9).
      expect(
        getIsDueDateOverdue({
          date: "2026-06-15",
          time: null,
          timeZone: "Pacific/Kiritimati",
        }),
      ).toBe(true);
      expect(
        getIsDueDateOverdue({
          date: "2026-06-15",
          time: null,
          timeZone: "Asia/Tokyo",
        }),
      ).toBe(false);
    });
  });

  describe("with a time", () => {
    it("is overdue once the time has passed", () => {
      expect(
        getIsDueDateOverdue({ date: "2026-06-15", time: "07:59", timeZone }),
      ).toBe(true);
    });

    it("is not overdue before the time is reached", () => {
      expect(
        getIsDueDateOverdue({ date: "2026-06-15", time: "08:01", timeZone }),
      ).toBe(false);
    });

    it("is not overdue at exactly the due time", () => {
      expect(
        getIsDueDateOverdue({ date: "2026-06-15", time: "08:00:00", timeZone }),
      ).toBe(false);
    });

    it("uses the due date's time zone to interpret the time", () => {
      // 10:00 in London (BST, UTC+1) is 09:00Z, which is before NOW.
      expect(
        getIsDueDateOverdue({
          date: "2026-06-15",
          time: "10:00",
          timeZone: "Europe/London",
        }),
      ).toBe(true);
      // 10:00 in New York is 14:00Z, which is after NOW.
      expect(
        getIsDueDateOverdue({ date: "2026-06-15", time: "10:00", timeZone }),
      ).toBe(false);
    });
  });
});
