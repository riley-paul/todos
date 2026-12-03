import { SegmentedControl, Select, Text } from "@radix-ui/themes";
import React from "react";

type Props = {
  /** ISO 24-hour time, e.g. "14:30". */
  selectedTime: string | null;
  setSelectedTime: (time: string) => void;
};

// 12-hour clock order: "12" comes first since it's hour 0 of each AM/PM half.
const HOUR_OPTIONS = Array.from({ length: 12 }, (_, i) =>
  pad(i === 0 ? 12 : i),
);
const MINUTE_OPTIONS = Array.from({ length: 4 }, (_, i) => pad(i * 15));

function pad(value: number) {
  return value.toString().padStart(2, "0");
}

function parseTime(time: string | null) {
  if (!time) return { hours: 9, minutes: 0 };
  const [hours, minutes] = time.split(":").map((part) => parseInt(part, 10));
  return { hours, minutes };
}

function toIsoTime(hours: number, minutes: number) {
  return `${pad(hours)}:${pad(minutes)}`;
}

const TimePicker: React.FC<Props> = ({ selectedTime, setSelectedTime }) => {
  const { hours, minutes } = parseTime(selectedTime);
  const isPm = hours >= 12;

  return (
    <div className="flex items-center gap-2">
      <Select.Root
        value={pad(hours % 12 || 12)}
        onValueChange={(hour) => {
          // "12" maps to 0 within its AM/PM half (12 AM = 0, 12 PM = 12).
          const newHour = parseInt(hour, 10) % 12;
          setSelectedTime(toIsoTime(isPm ? newHour + 12 : newHour, minutes));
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
          {HOUR_OPTIONS.map((hour) => (
            <Select.Item
              key={hour}
              value={hour}
              data-testid={`time-picker-hour-option-${hour}`}
            >
              {hour}
            </Select.Item>
          ))}
        </Select.Content>
      </Select.Root>

      <Text>:</Text>

      <Select.Root
        value={pad(minutes)}
        onValueChange={(minute) => {
          setSelectedTime(toIsoTime(hours, parseInt(minute, 10)));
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
          {MINUTE_OPTIONS.map((minute) => (
            <Select.Item
              key={minute}
              value={minute}
              data-testid={`time-picker-minute-option-${minute}`}
            >
              {minute}
            </Select.Item>
          ))}
        </Select.Content>
      </Select.Root>

      <SegmentedControl.Root
        value={isPm ? "PM" : "AM"}
        onValueChange={(amPm) => {
          if (amPm === "AM" && isPm) {
            setSelectedTime(toIsoTime(hours - 12, minutes));
          } else if (amPm === "PM" && !isPm) {
            setSelectedTime(toIsoTime(hours + 12, minutes));
          }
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
