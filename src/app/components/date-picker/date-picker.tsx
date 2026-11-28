import React, { useState } from "react";
import {
  add,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  getDay,
  isEqual,
  isSameMonth,
  isToday,
  parse,
  startOfToday,
  startOfWeek,
} from "date-fns";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { cn } from "@/app/lib/utils";
import {
  Heading,
  IconButton,
  Separator,
  Text,
  type ButtonProps,
} from "@radix-ui/themes";
import { ACCENT_COLOR } from "@/lib/constants";

type Props = {
  selectedDate: Date | null;
  setSelectedDate: (date: Date | null) => void;
};

const colStartClasses = [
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
  selectedDay: Date;
  firstDayCurrentMonth: Date;
  onClick: (day: Date) => void;
}> = ({ day, selectedDay, firstDayCurrentMonth, onClick }) => {
  const isSelected = isEqual(day, selectedDay);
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
    colStartClasses[getDay(day)],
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

const DatePicker: React.FC<Props> = ({}) => {
  const today = startOfToday();
  const [selectedDay, setSelectedDay] = useState(today);
  const [currentMonth, setCurrentMonth] = useState(format(today, "MMM-yyyy"));
  const firstDayCurrentMonth = parse(currentMonth, "MMM-yyyy", new Date());

  const days = eachDayOfInterval({
    start: startOfWeek(firstDayCurrentMonth),
    end: endOfWeek(endOfMonth(firstDayCurrentMonth)),
  });

  function previousMonth() {
    const firstDayNextMonth = add(firstDayCurrentMonth, { months: -1 });
    setCurrentMonth(format(firstDayNextMonth, "MMM-yyyy"));
  }

  function nextMonth() {
    const firstDayNextMonth = add(firstDayCurrentMonth, { months: 1 });
    setCurrentMonth(format(firstDayNextMonth, "MMM-yyyy"));
  }

  return (
    <div className="grid max-w-xs gap-6">
      <header className="flex items-center justify-between px-4">
        <IconButton
          variant="ghost"
          color="gray"
          size="2"
          type="button"
          onClick={previousMonth}
        >
          <span className="sr-only">Previous month</span>
          <ChevronLeftIcon className="size-5" aria-hidden="true" />
        </IconButton>

        <Heading as="h2" size="3" weight="bold">
          {format(firstDayCurrentMonth, "MMMM yyyy")}
        </Heading>

        <IconButton
          variant="ghost"
          color="gray"
          size="2"
          type="button"
          onClick={nextMonth}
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

        <section className="grid grid-cols-7 gap-y-4">
          {days.map((day) => (
            <DayButton
              key={day.toString()}
              day={day}
              selectedDay={selectedDay}
              firstDayCurrentMonth={firstDayCurrentMonth}
              onClick={(day) => setSelectedDay(day)}
            />
          ))}
        </section>
      </article>
    </div>
  );
};

export default DatePicker;
