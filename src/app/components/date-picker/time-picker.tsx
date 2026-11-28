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
          const newHour = parseInt(hour, 10);
          if (newTimeHours >= 12) {
            newTime.setHours(newHour + 12);
          } else {
            newTime.setHours(newHour);
          }
          setSelectedTime(newTime);
        }}
      >
        <Select.Trigger
          placeholder="Hour"
          variant="soft"
          color="gray"
          className="flex-1"
        />
        <Select.Content>
          {eachHourOfInterval({
            start: today,
            end: add(today, { hours: 11 }),
          }).map((hour) => (
            <Select.Item key={hour.toString()} value={format(hour, "hh")}>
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
        />
        <Select.Content>
          {eachMinuteOfInterval(
            {
              start: today,
              end: add(today, { minutes: 59 }),
            },
            { step: 15 },
          ).map((minute) => (
            <Select.Item key={minute.toString()} value={format(minute, "mm")}>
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
        <SegmentedControl.Item value="AM">AM</SegmentedControl.Item>
        <SegmentedControl.Item value="PM">PM</SegmentedControl.Item>
      </SegmentedControl.Root>
    </div>
  );
};

export default TimePicker;
