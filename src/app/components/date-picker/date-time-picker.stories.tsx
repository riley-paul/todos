import type { Meta, StoryObj } from "@storybook/tanstack-react";
import { useState } from "react";
import { fn } from "storybook/test";
import DateTimePicker from "./date-time-picker";

const meta = {
  title: "Components/DateTimePicker",
  component: DateTimePicker,
  args: {
    selectedDateTime: new Date(2026, 10, 27, 9, 0),
    setSelectedDateTime: fn(),
  },
  // DateTimePicker is controlled, so keep the selected date-time in local state to make it interactive.
  render: function Render(args) {
    // The date control emits a timestamp, so normalize it back into a Date.
    const [selectedDateTime, setSelectedDateTime] = useState<Date>(
      new Date(args.selectedDateTime),
    );

    return (
      <div className="max-w-xs">
        <DateTimePicker
          selectedDateTime={selectedDateTime}
          setSelectedDateTime={(dateTime) => {
            setSelectedDateTime(dateTime);
            args.setSelectedDateTime(dateTime);
          }}
        />
      </div>
    );
  },
} satisfies Meta<typeof DateTimePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
