import type { Meta, StoryObj } from "@storybook/tanstack-react";
import { Button, Dialog, DropdownMenu } from "@radix-ui/themes";
import { format } from "date-fns";
import { XIcon } from "lucide-react";
import { useState } from "react";
import { fn } from "storybook/test";
import MenuDrawer from "@/app/components/ui/menu/menu-drawer";
import MenuDrawerContent from "@/app/components/ui/menu/menu-drawer-content";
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

// Mirrors the mobile branch of ResponsiveMenu: the picker is rendered inside the menu drawer.
// useIsMobile is a `max-width` media query, so pinning the preview iframe to a mobile
// viewport (320px wide) makes it return true without mocking the hook.
export const InMobileDrawer: Story = {
  globals: {
    viewport: { value: "mobile2", isRotated: false },
  },
  render: function Render(args) {
    const [selectedDate, setSelectedDate] = useState(args.selectedDate);
    const [open, setOpen] = useState(true);

    return (
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger>
          <Button variant="soft">{selectedDate ?? "Pick a date"}</Button>
        </Dialog.Trigger>
        <MenuDrawerContent>
          <MenuDrawer
            menuItems={[
              {
                key: "date-picker",
                type: "custom",
                component: (
                  <DatePicker
                    selectedDate={selectedDate}
                    setSelectedDate={(date) => {
                      setSelectedDate(date);
                      args.setSelectedDate(date);
                    }}
                  />
                ),
              },
              { type: "separator" },
              {
                key: "clear-selection",
                type: "item",
                icon: <XIcon className="size-4 opacity-70" />,
                text: "Clear selection",
                onClick: () => setSelectedDate(null),
                disabled: !selectedDate,
              },
            ]}
          />
        </MenuDrawerContent>
      </Dialog.Root>
    );
  },
};

// Mirrors how the picker is rendered inside a dropdown menu in the app, held open so it can be inspected.
export const InDropdown: Story = {
  render: function Render(args) {
    const [selectedDate, setSelectedDate] = useState(args.selectedDate);

    return (
      <div className="min-h-112">
        <DropdownMenu.Root modal={false} open>
          <DropdownMenu.Trigger>
            <Button variant="soft">
              {selectedDate ?? "Pick a date"}
              <DropdownMenu.TriggerIcon />
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Content
            align="start"
            side="bottom"
            className="min-w-32"
          >
            <DatePicker
              selectedDate={selectedDate}
              setSelectedDate={(date) => {
                setSelectedDate(date);
                args.setSelectedDate(date);
              }}
            />
            <DropdownMenu.Separator />
            <DropdownMenu.Item>Clear selection</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Root>
      </div>
    );
  },
};
