import React, { useState } from "react";
import {
  add,
  eachDayOfInterval,
  eachMonthOfInterval,
  eachYearOfInterval,
  endOfMonth,
  endOfWeek,
  endOfYear,
  format,
  getDay,
  isSameMonth,
  isToday,
  parse,
  startOfDay,
  startOfToday,
  startOfWeek,
  startOfYear,
} from "date-fns";
import { ChevronLeftIcon, ChevronRightIcon, DotIcon } from "lucide-react";
import { cn } from "@/app/lib/utils";
import {
  IconButton,
  Select,
  Text,
  Tooltip,
  type ButtonProps,
  type IconButtonProps,
} from "@radix-ui/themes";
import { ACCENT_COLOR } from "@/lib/constants";

type Size = "sm" | "lg";

type Props = {
  /** ISO calendar date, e.g. "2026-12-02". */
  selectedDate: string | null;
  setSelectedDate: (date: string) => void;
  size?: Size;
};

const ISO_DATE_FORMAT = "yyyy-MM-dd";
const CURRENT_MONTH_FORMAT = "MMM-yyyy";
const COL_START_CLASSES = [
  "",
  "col-start-2",
  "col-start-3",
  "col-start-4",
  "col-start-5",
  "col-start-6",
  "col-start-7",
];

const DayButton: React.FC<{
  day: Date;
  selectedDay: string | null;
  firstDayCurrentMonth: Date;
  onClick: (day: string) => void;
}> = ({ day, selectedDay, firstDayCurrentMonth, onClick }) => {
  const isoDay = format(day, ISO_DATE_FORMAT);
  const isSelected = isoDay === selectedDay;
  const isCurrentMonth = isSameMonth(day, firstDayCurrentMonth);
  const isTodayDate = isToday(day);

  const getVariant = (): ButtonProps["variant"] => {
    if (isSelected) return "solid";
    return "ghost";
  };

  const getColor = (): ButtonProps["color"] => {
    if (isTodayDate) return "red";
    if (isSelected) return ACCENT_COLOR;
    return "gray";
  };

  const className = cn(
    "text-2 m-0 p-0 size-7",
    !isCurrentMonth && !isSelected && "opacity-50",
    COL_START_CLASSES[getDay(day)],
  );

  return (
    <div className="flex w-full items-center justify-center">
      <IconButton
        variant={getVariant()}
        color={getColor()}
        highContrast={!isSelected && !isTodayDate}
        size="1"
        type="button"
        radius="full"
        aria-pressed={isSelected}
        aria-label={format(day, "do MMMM yyyy")}
        data-testid={`day-${isoDay}`}
        className={className}
        onClick={() => onClick(isoDay)}
      >
        <time dateTime={isoDay}>{format(day, "d")}</time>
      </IconButton>
    </div>
  );
};

const MonthYearSelect: React.FC<{
  currentMonth: string;
  setCurrentMonth: (month: string) => void;
  currentYear: string;
  setCurrentYear: (year: string) => void;
}> = ({ currentMonth, setCurrentMonth, currentYear, setCurrentYear }) => {
  const today = startOfToday();
  return (
    <div className="flex items-center gap-3">
      <Select.Root value={currentMonth} onValueChange={setCurrentMonth}>
        <Select.Trigger
          variant="ghost"
          data-testid="date-picker-month-trigger"
        />
        <Select.Content>
          {eachMonthOfInterval({
            start: startOfYear(today),
            end: endOfYear(today),
          }).map((month) => (
            <Select.Item
              key={month.toString()}
              value={format(month, "MMM")}
              data-testid={`date-picker-month-option-${format(month, "MMM")}`}
            >
              {format(month, "MMMM")}
            </Select.Item>
          ))}
        </Select.Content>
      </Select.Root>
      <Select.Root value={currentYear} onValueChange={setCurrentYear}>
        <Select.Trigger
          variant="ghost"
          data-testid="date-picker-year-trigger"
        />
        <Select.Content>
          {eachYearOfInterval({
            start: add(startOfYear(today), { years: -30 }),
            end: add(endOfYear(today), { years: 30 }),
          }).map((year) => (
            <Select.Item
              key={year.toString()}
              value={format(year, "yyyy")}
              data-testid={`date-picker-year-option-${format(year, "yyyy")}`}
            >
              {format(year, "yyyy")}
            </Select.Item>
          ))}
        </Select.Content>
      </Select.Root>
    </div>
  );
};

const DatePicker: React.FC<Props> = ({ selectedDate, setSelectedDate }) => {
  const [currentMonth, setCurrentMonth] = useState<string>(
    format(
      selectedDate ? startOfDay(selectedDate) : startOfToday(),
      CURRENT_MONTH_FORMAT,
    ),
  );
  const firstDayCurrentMonth = parse(
    currentMonth,
    CURRENT_MONTH_FORMAT,
    new Date(),
  );

  const days = eachDayOfInterval({
    start: startOfWeek(firstDayCurrentMonth),
    end: endOfWeek(endOfMonth(firstDayCurrentMonth)),
  });

  function previousMonth() {
    const firstDayNextMonth = add(firstDayCurrentMonth, { months: -1 });
    setCurrentMonth(format(firstDayNextMonth, CURRENT_MONTH_FORMAT));
  }

  function nextMonth() {
    const firstDayNextMonth = add(firstDayCurrentMonth, { months: 1 });
    setCurrentMonth(format(firstDayNextMonth, CURRENT_MONTH_FORMAT));
  }

  const iconButtonProps: IconButtonProps = {
    variant: "ghost",
    color: "gray",
    size: "1",
    type: "button",
  };

  return (
    <div className="grid min-w-64 gap-3">
      <header className="mx-3 flex h-10 items-center justify-between border-b">
        <MonthYearSelect
          currentMonth={currentMonth.split("-")[0]}
          setCurrentMonth={(month) => {
            setCurrentMonth((prev) => {
              const [, year] = prev.split("-");
              const newDate = parse(
                `${month}-${year}`,
                CURRENT_MONTH_FORMAT,
                new Date(),
              );
              return format(newDate, CURRENT_MONTH_FORMAT);
            });
          }}
          currentYear={currentMonth.split("-")[1]}
          setCurrentYear={(year) => {
            setCurrentMonth((prev) => {
              const [month] = prev.split("-");
              const newDate = parse(
                `${month}-${year}`,
                CURRENT_MONTH_FORMAT,
                new Date(),
              );
              return format(newDate, CURRENT_MONTH_FORMAT);
            });
          }}
        />

        <div className="flex shrink-0 gap-1">
          <Tooltip content="Previous month" side="bottom">
            <IconButton
              {...iconButtonProps}
              onClick={previousMonth}
              data-testid="date-picker-previous-month"
            >
              <span className="sr-only">Previous month</span>
              <ChevronLeftIcon className="size-4" />
            </IconButton>
          </Tooltip>

          <Tooltip content="Today" side="bottom">
            <IconButton
              {...iconButtonProps}
              onClick={() => {
                const today = startOfToday();
                setCurrentMonth(format(today, CURRENT_MONTH_FORMAT));
                setSelectedDate(format(today, ISO_DATE_FORMAT));
              }}
              data-testid="date-picker-today"
            >
              <span className="sr-only">Today</span>
              <DotIcon className="size-4" />
            </IconButton>
          </Tooltip>

          <Tooltip content="Next month" side="bottom">
            <IconButton
              {...iconButtonProps}
              onClick={nextMonth}
              data-testid="date-picker-next-month"
            >
              <span className="sr-only">Next month</span>
              <ChevronRightIcon className="size-4" />
            </IconButton>
          </Tooltip>
        </div>
      </header>

      <article className="grid gap-4 p-1">
        <section className="grid grid-cols-7 text-center">
          {eachDayOfInterval({
            start: startOfWeek(firstDayCurrentMonth),
            end: endOfWeek(firstDayCurrentMonth),
          }).map((day) => (
            <Text key={day.toString()} color="gray" size="1">
              {format(day, "EEEEEE")}
            </Text>
          ))}
        </section>

        <section className="grid grid-cols-7 gap-y-3">
          {days.map((day) => (
            <DayButton
              key={day.toString()}
              day={day}
              selectedDay={selectedDate}
              firstDayCurrentMonth={firstDayCurrentMonth}
              onClick={setSelectedDate}
            />
          ))}
        </section>
      </article>
    </div>
  );
};

export default DatePicker;
