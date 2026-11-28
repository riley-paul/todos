import React from "react";
import TimePicker from "./time-picker";
import DatePicker from "./date-picker";
import { Text } from "@radix-ui/themes";
import { format } from "date-fns";

type Props = {
  selectedDateTime: Date;
  setSelectedDateTime: (dateTime: Date) => void;
};

const DateTimePicker: React.FC<Props> = ({
  selectedDateTime,
  setSelectedDateTime,
}) => {
  return (
    <div className="grid gap-6">
      <DatePicker
        selectedDate={selectedDateTime}
        setSelectedDate={setSelectedDateTime}
      />
      <div className="px-2">
        <TimePicker
          selectedTime={selectedDateTime}
          setSelectedTime={setSelectedDateTime}
        />
      </div>
      <Text size="2" color="gray" className="px-2">
        <time>{format(selectedDateTime, "PPpp")}</time>
      </Text>
    </div>
  );
};

export default DateTimePicker;
