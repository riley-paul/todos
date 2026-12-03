import type { Meta, StoryObj } from "@storybook/tanstack-react";
import { format } from "date-fns";
import { useState } from "react";
import { fn } from "storybook/test";
import DatePicker from "./date-picker";

const meta = {
  title: "Components/DatePicker",
  component: DatePicker,
  args: {
    selectedDate: format(new Date(), "yyyy-MM-dd"),
    setSelectedDate: fn(),
  },
  // DatePicker is controlled, so keep the selected date in local state to make it interactive.
  render: function Render(args) {
    const [selectedDate, setSelectedDate] = useState(args.selectedDate);

    return (
      <div className="grid max-w-xs gap-6">
        <DatePicker
          selectedDate={selectedDate}
          setSelectedDate={(date) => {
            setSelectedDate(date);
            args.setSelectedDate(date);
          }}
        />
        <time className="text-sm text-gray-500">
          Selected date: {selectedDate}
        </time>
      </div>
    );
  },
} satisfies Meta<typeof DatePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
