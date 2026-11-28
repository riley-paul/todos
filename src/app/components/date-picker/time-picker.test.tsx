// @vitest-environment jsdom
import { Theme } from "@radix-ui/themes";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { getDate, getMonth, getYear } from "date-fns";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import TimePicker from "./time-picker";

// jsdom doesn't implement these APIs, but Radix Select relies on them.
beforeAll(() => {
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

const renderTimePicker = (selectedTime: Date) => {
  const setSelectedTime = vi.fn<(time: Date) => void>();
  render(
    <Theme>
      <TimePicker
        selectedTime={selectedTime}
        setSelectedTime={setSelectedTime}
      />
    </Theme>,
  );
  return { setSelectedTime, user: userEvent.setup() };
};

const getNewTime = (setSelectedTime: ReturnType<typeof vi.fn>) => {
  expect(setSelectedTime).toHaveBeenCalledTimes(1);
  return setSelectedTime.mock.calls[0][0] as Date;
};

const expectSameDate = (actual: Date, expected: Date) => {
  expect({
    year: getYear(actual),
    month: getMonth(actual),
    date: getDate(actual),
  }).toEqual({
    year: getYear(expected),
    month: getMonth(expected),
    date: getDate(expected),
  });
};

const selectOption = async (
  user: ReturnType<typeof userEvent.setup>,
  field: "hour" | "minute",
  option: string,
) => {
  await user.click(screen.getByTestId(`time-picker-${field}-trigger`));
  await user.click(
    await screen.findByTestId(`time-picker-${field}-option-${option}`),
  );
};

const selectHour = (user: ReturnType<typeof userEvent.setup>, hour: string) =>
  selectOption(user, "hour", hour);

const selectMinute = (
  user: ReturnType<typeof userEvent.setup>,
  minute: string,
) => selectOption(user, "minute", minute);

// Dates chosen to cover month/year boundaries and a leap day.
const dates = [
  ["a mid-month date", new Date(2026, 2, 15)],
  ["the last day of a month", new Date(2026, 3, 30)],
  ["the last day of the year", new Date(2026, 11, 31)],
  ["the first day of the year", new Date(2027, 0, 1)],
  ["a leap day", new Date(2028, 1, 29)],
] as const;

const withTime = (date: Date, hours: number, minutes: number) => {
  const d = new Date(date);
  d.setHours(hours, minutes, 0, 0);
  return d;
};

describe("TimePicker", () => {
  describe.each(dates)("on %s", (_, date) => {
    describe("changing the hour", () => {
      it.each([
        { from: [9, 30], hour: "03", expected: [3, 30] },
        { from: [9, 30], hour: "11", expected: [11, 30] },
        { from: [9, 30], hour: "12", expected: [0, 30] },
        { from: [0, 15], hour: "05", expected: [5, 15] },
        { from: [21, 30], hour: "03", expected: [15, 30] },
        { from: [21, 30], hour: "11", expected: [23, 30] },
        { from: [21, 30], hour: "12", expected: [12, 30] },
        { from: [12, 45], hour: "01", expected: [13, 45] },
      ])(
        "from $from.0:$from.1 to $hour keeps the date",
        async ({ from, hour, expected }) => {
          const selectedTime = withTime(date, from[0], from[1]);
          const { setSelectedTime, user } = renderTimePicker(selectedTime);

          await selectHour(user, hour);

          const newTime = getNewTime(setSelectedTime);
          expectSameDate(newTime, date);
          expect(newTime.getHours()).toBe(expected[0]);
          expect(newTime.getMinutes()).toBe(expected[1]);
        },
      );
    });

    describe("changing the minute", () => {
      it.each([
        { from: [0, 0], minute: "45" },
        { from: [9, 30], minute: "00" },
        { from: [23, 45], minute: "15" },
      ])(
        "from $from.0:$from.1 to :$minute keeps the date",
        async ({ from, minute }) => {
          const selectedTime = withTime(date, from[0], from[1]);
          const { setSelectedTime, user } = renderTimePicker(selectedTime);

          await selectMinute(user, minute);

          const newTime = getNewTime(setSelectedTime);
          expectSameDate(newTime, date);
          expect(newTime.getHours()).toBe(from[0]);
          expect(newTime.getMinutes()).toBe(parseInt(minute, 10));
        },
      );
    });

    describe("changing AM/PM", () => {
      it.each([
        { from: [0, 0], amPm: "pm", expected: [12, 0] },
        { from: [11, 45], amPm: "pm", expected: [23, 45] },
        { from: [12, 0], amPm: "am", expected: [0, 0] },
        { from: [23, 45], amPm: "am", expected: [11, 45] },
      ])(
        "from $from.0:$from.1 to $amPm keeps the date",
        async ({ from, amPm, expected }) => {
          const selectedTime = withTime(date, from[0], from[1]);
          const { setSelectedTime, user } = renderTimePicker(selectedTime);

          await user.click(screen.getByTestId(`time-picker-${amPm}`));

          const newTime = getNewTime(setSelectedTime);
          expectSameDate(newTime, date);
          expect(newTime.getHours()).toBe(expected[0]);
          expect(newTime.getMinutes()).toBe(expected[1]);
        },
      );
    });
  });
});
