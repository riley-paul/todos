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
  getDate,
  getDay,
  getMonth,
  getYear,
  isSameDay,
  isSameMonth,
  isToday,
  parse,
  startOfToday,
  startOfWeek,
  startOfYear,
} from "date-fns";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { cn } from "@/app/lib/utils";
import {
  IconButton,
  Select,
  Separator,
  Text,
  type ButtonProps,
} from "@radix-ui/themes";
import { ACCENT_COLOR } from "@/lib/constants";

type Props = {
  selectedDate: Date;
  setSelectedDate: (date: Date) => void;
};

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
  selectedDay: Date | null;
  firstDayCurrentMonth: Date;
  onClick: (day: Date) => void;
}> = ({ day, selectedDay, firstDayCurrentMonth, onClick }) => {
  const isSelected = !!selectedDay && isSameDay(day, selectedDay);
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
    "mx-auto my-0 size-8 p-0",
    !isCurrentMonth && !isSelected && "opacity-50",
    COL_START_CLASSES[getDay(day)],
  );

  return (
    <IconButton
      variant={getVariant()}
      color={getColor()}
      highContrast={!isSelected && !isTodayDate}
      size="2"
      type="button"
      radius="full"
      aria-pressed={isSelected}
      aria-label={format(day, "do MMMM yyyy")}
      data-testid={`day-${format(day, "yyyy-MM-dd")}`}
      className={className}
      onClick={() => onClick(day)}
    >
      <time dateTime={format(day, "yyyy-MM-dd")}>{format(day, "d")}</time>
    </IconButton>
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
  const today = startOfToday();
  const [currentMonth, setCurrentMonth] = useState<string>(
    format(today, CURRENT_MONTH_FORMAT),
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

  // Only change the calendar date so the time of day is preserved.
  function selectDay(day: Date) {
    const newDate = new Date(selectedDate);
    newDate.setFullYear(getYear(day), getMonth(day), getDate(day));
    setSelectedDate(newDate);
  }

  return (
    <div className="grid gap-6">
      <header className="flex items-center justify-between px-4">
        <IconButton
          variant="ghost"
          color="gray"
          size="2"
          type="button"
          onClick={previousMonth}
          data-testid="date-picker-previous-month"
        >
          <span className="sr-only">Previous month</span>
          <ChevronLeftIcon className="size-5" aria-hidden="true" />
        </IconButton>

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

        <IconButton
          variant="ghost"
          color="gray"
          size="2"
          type="button"
          onClick={nextMonth}
          data-testid="date-picker-next-month"
        >
          <span className="sr-only">Next month</span>
          <ChevronRightIcon className="size-5" aria-hidden="true" />
        </IconButton>
      </header>

      <div className="px-2">
        <Separator size="4" />
      </div>

      <article className="grid gap-5">
        <section className="grid grid-cols-7 text-center">
          {eachDayOfInterval({
            start: startOfWeek(firstDayCurrentMonth),
            end: endOfWeek(firstDayCurrentMonth),
          }).map((day) => (
            <Text key={day.toString()} color="gray" size="1">
              {format(day, "EEE")}
            </Text>
          ))}
        </section>

        <section className="grid grid-cols-7 gap-y-5">
          {days.map((day) => (
            <DayButton
              key={day.toString()}
              day={day}
              selectedDay={selectedDate}
              firstDayCurrentMonth={firstDayCurrentMonth}
              onClick={selectDay}
            />
          ))}
        </section>

        {/*<section className="flex justify-end px-4">
          <Button
            size="1"
            radius="full"
            variant="soft"
            onClick={() => {
              setCurrentMonth(format(today, CURRENT_MONTH_FORMAT));
              setSelectedDate(today);
            }}
          >
            Today
          </Button>
        </section>*/}
      </article>
    </div>
  );
};

export default DatePicker;
