import type { Meta, StoryObj } from "@storybook/tanstack-react";
import { useState } from "react";
import { fn } from "storybook/test";
import DatePicker from "./date-picker";

const meta = {
  title: "Components/DatePicker",
  component: DatePicker,
  args: {
    selectedDate: null,
    setSelectedDate: fn(),
  },
  // DatePicker is controlled, so keep the selected date in local state to make it interactive.
  render: function Render(args) {
    // The date control emits a timestamp, so normalize it back into a Date.
    const [selectedDate, setSelectedDate] = useState<Date | null>(
      args.selectedDate ? new Date(args.selectedDate) : null,
    );

    return (
      <DatePicker
        selectedDate={selectedDate}
        setSelectedDate={(date) => {
          setSelectedDate(date);
          args.setSelectedDate(date);
        }}
      />
    );
  },
} satisfies Meta<typeof DatePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithSelectedDate: Story = {
  args: {
    selectedDate: new Date(2026, 10, 27),
  },
};
