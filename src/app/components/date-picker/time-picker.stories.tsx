import type { Meta, StoryObj } from "@storybook/tanstack-react";
import { format } from "date-fns";
import { useState } from "react";
import { fn } from "storybook/test";
import TimePicker from "./time-picker";

const meta = {
  title: "Components/TimePicker",
  component: TimePicker,
  args: {
    selectedTime: format(new Date(), "HH:mm"),
    setSelectedTime: fn(),
  },
  // TimePicker is controlled, so keep the selected time in local state to make it interactive.
  render: function Render(args) {
    const [selectedTime, setSelectedTime] = useState(args.selectedTime);

    return (
      <div className="grid max-w-xs gap-6">
        <TimePicker
          selectedTime={selectedTime}
          setSelectedTime={(time) => {
            setSelectedTime(time);
            args.setSelectedTime(time);
          }}
        />
        <time className="text-sm text-gray-500">
          Selected time: {selectedTime}
        </time>
      </div>
    );
  },
} satisfies Meta<typeof TimePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
