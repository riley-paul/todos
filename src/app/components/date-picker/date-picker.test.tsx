// @vitest-environment jsdom
import { Theme } from "@radix-ui/themes";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { format, getDate, getMonth, getYear } from "date-fns";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import DatePicker from "./date-picker";

// The calendar opens on the current month, so pin "today" for deterministic tests.
const TODAY = new Date(2026, 5, 15, 12, 0, 0, 0);

// jsdom doesn't implement these APIs, but Radix Select relies on them.
beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(TODAY);

  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.setPointerCapture ??= () => {};
  Element.prototype.releasePointerCapture ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
});

afterEach(() => {
  cleanup();
});

afterAll(() => {
  vi.useRealTimers();
});

type User = ReturnType<typeof userEvent.setup>;

const renderDatePicker = (selectedDate: Date) => {
  const setSelectedDate = vi.fn<(date: Date) => void>();
  render(
    <Theme>
      <DatePicker
        selectedDate={selectedDate}
        setSelectedDate={setSelectedDate}
      />
    </Theme>,
  );
  return { setSelectedDate, user: userEvent.setup() };
};

const getNewDate = (setSelectedDate: ReturnType<typeof vi.fn>) => {
  expect(setSelectedDate).toHaveBeenCalledTimes(1);
  return setSelectedDate.mock.calls[0][0] as Date;
};

const getTimeParts = (date: Date) => ({
  hours: date.getHours(),
  minutes: date.getMinutes(),
  seconds: date.getSeconds(),
  milliseconds: date.getMilliseconds(),
});

const getDateParts = (date: Date) => ({
  year: getYear(date),
  month: getMonth(date),
  date: getDate(date),
});

const selectOption = async (
  user: User,
  field: "month" | "year",
  option: string,
) => {
  await user.click(screen.getByTestId(`date-picker-${field}-trigger`));
  await user.click(
    await screen.findByTestId(`date-picker-${field}-option-${option}`),
  );
};

const navigateTo = async (user: User, date: Date) => {
  await selectOption(user, "year", format(date, "yyyy"));
  await selectOption(user, "month", format(date, "MMM"));
};

const clickDay = (user: User, date: Date) =>
  user.click(screen.getByTestId(`day-${format(date, "yyyy-MM-dd")}`));

const withTime = (
  date: Date,
  hours: number,
  minutes: number,
  seconds = 0,
  milliseconds = 0,
) => {
  const d = new Date(date);
  d.setHours(hours, minutes, seconds, milliseconds);
  return d;
};

// Selected dates with a variety of times, including seconds and milliseconds.
const selectedDates = [
  ["midnight", withTime(TODAY, 0, 0)],
  ["a morning time", withTime(TODAY, 9, 30)],
  ["noon", withTime(TODAY, 12, 0)],
  ["a time with seconds and milliseconds", withTime(TODAY, 23, 45, 30, 500)],
  [
    "the last day of a 31-day month",
    withTime(new Date(2026, 0, 31), 18, 15, 10, 250),
  ],
] as const;

// Target days that aren't in the initially visible month are reached via the month/year selects.
const targetDays = [
  ["a day in the visible month", new Date(2026, 5, 20)],
  ["the first day of a month", new Date(2026, 6, 1)],
  ["a shorter month than the selected date's", new Date(2026, 1, 28)],
  ["the last day of the year", new Date(2025, 11, 31)],
  ["the first day of the year", new Date(2027, 0, 1)],
  ["a leap day", new Date(2028, 1, 29)],
] as const;

describe("DatePicker", () => {
  describe.each(selectedDates)("with %s selected", (_, selectedDate) => {
    it.each(targetDays)(
      "selecting %s keeps the time and sets the date",
      async (_, targetDay) => {
        const { setSelectedDate, user } = renderDatePicker(selectedDate);

        await navigateTo(user, targetDay);
        await clickDay(user, targetDay);

        const newDate = getNewDate(setSelectedDate);
        expect(getTimeParts(newDate)).toEqual(getTimeParts(selectedDate));
        expect(getDateParts(newDate)).toEqual(getDateParts(targetDay));
      },
    );

    it("selecting a day in the previous month keeps the time", async () => {
      const { setSelectedDate, user } = renderDatePicker(selectedDate);

      await user.click(screen.getByTestId("date-picker-previous-month"));
      await clickDay(user, new Date(2026, 4, 10));

      const newDate = getNewDate(setSelectedDate);
      expect(getTimeParts(newDate)).toEqual(getTimeParts(selectedDate));
      expect(getDateParts(newDate)).toEqual({ year: 2026, month: 4, date: 10 });
    });

    it("selecting a day in the next month keeps the time", async () => {
      const { setSelectedDate, user } = renderDatePicker(selectedDate);

      await user.click(screen.getByTestId("date-picker-next-month"));
      await clickDay(user, new Date(2026, 6, 10));

      const newDate = getNewDate(setSelectedDate);
      expect(getTimeParts(newDate)).toEqual(getTimeParts(selectedDate));
      expect(getDateParts(newDate)).toEqual({ year: 2026, month: 6, date: 10 });
    });

    it("navigating between months doesn't change the selected date", async () => {
      const { setSelectedDate, user } = renderDatePicker(selectedDate);

      await user.click(screen.getByTestId("date-picker-previous-month"));
      await user.click(screen.getByTestId("date-picker-next-month"));
      await navigateTo(user, new Date(2028, 1, 1));

      expect(setSelectedDate).not.toHaveBeenCalled();
    });

    it("highlights the selected day regardless of its time", async () => {
      const { user } = renderDatePicker(selectedDate);

      await navigateTo(user, selectedDate);

      expect(
        screen
          .getByTestId(`day-${format(selectedDate, "yyyy-MM-dd")}`)
          .getAttribute("aria-pressed"),
      ).toBe("true");
    });
  });
});
