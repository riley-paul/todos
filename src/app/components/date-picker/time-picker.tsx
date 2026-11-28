import { SegmentedControl, Select, Text } from "@radix-ui/themes";
import {
  add,
  eachHourOfInterval,
  eachMinuteOfInterval,
  format,
  getHours,
  startOfToday,
} from "date-fns";
import React from "react";

type Props = {
  selectedTime: Date;
  setSelectedTime: (time: Date) => void;
};

const TimePicker: React.FC<Props> = ({ selectedTime, setSelectedTime }) => {
  const today = startOfToday();
  return (
    <div className="flex items-center gap-2">
      <Select.Root
        value={format(selectedTime, "hh")}
        onValueChange={(hour) => {
          const newTime = new Date(selectedTime);
          const newTimeHours = getHours(newTime);
          // "12" is hour 0 of its AM/PM half (12 AM = 0, 12 PM = 12).
          const newHour = parseInt(hour, 10) % 12;
          newTime.setHours(newTimeHours >= 12 ? newHour + 12 : newHour);
          setSelectedTime(newTime);
        }}
      >
        <Select.Trigger
          placeholder="Hour"
          variant="soft"
          color="gray"
          className="flex-1"
          data-testid="time-picker-hour-trigger"
        />
        <Select.Content>
          {eachHourOfInterval({
            start: today,
            end: add(today, { hours: 11 }),
          }).map((hour) => (
            <Select.Item
              key={hour.toString()}
              value={format(hour, "hh")}
              data-testid={`time-picker-hour-option-${format(hour, "hh")}`}
            >
              {format(hour, "hh")}
            </Select.Item>
          ))}
        </Select.Content>
      </Select.Root>

      <Text>:</Text>

      <Select.Root
        value={format(selectedTime, "mm")}
        onValueChange={(minute) => {
          const newTime = new Date(selectedTime);
          newTime.setMinutes(parseInt(minute, 10));
          newTime.setSeconds(0);
          setSelectedTime(newTime);
        }}
      >
        <Select.Trigger
          placeholder="Minute"
          variant="soft"
          color="gray"
          className="flex-1"
          data-testid="time-picker-minute-trigger"
        />
        <Select.Content>
          {eachMinuteOfInterval(
            {
              start: today,
              end: add(today, { minutes: 59 }),
            },
            { step: 15 },
          ).map((minute) => (
            <Select.Item
              key={minute.toString()}
              value={format(minute, "mm")}
              data-testid={`time-picker-minute-option-${format(minute, "mm")}`}
            >
              {format(minute, "mm")}
            </Select.Item>
          ))}
        </Select.Content>
      </Select.Root>

      <SegmentedControl.Root
        value={format(selectedTime, "a")}
        onValueChange={(amPm) => {
          const newTime = new Date(selectedTime);
          const newTimeHours = getHours(newTime);
          if (amPm === "AM" && newTimeHours >= 12) {
            newTime.setHours(newTimeHours - 12);
          } else if (amPm === "PM" && newTimeHours < 12) {
            newTime.setHours(newTimeHours + 12);
          }
          setSelectedTime(newTime);
        }}
      >
        <SegmentedControl.Item value="AM" data-testid="time-picker-am">
          AM
        </SegmentedControl.Item>
        <SegmentedControl.Item value="PM" data-testid="time-picker-pm">
          PM
        </SegmentedControl.Item>
      </SegmentedControl.Root>
    </div>
  );
};

export default TimePicker;
