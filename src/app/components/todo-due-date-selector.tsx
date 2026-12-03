import { Button, IconButton, Popover } from "@radix-ui/themes";
import React from "react";
import type { DueDateInput } from "../gql.gen";
import { ClockIcon } from "lucide-react";
import DatePicker from "./date-picker/date-picker";

import { format, parseISO, startOfToday } from "date-fns";
import { tz } from "@date-fns/tz";

type Props = {
  dueDate: DueDateInput | null;
  setDueDate: (dueDate: DueDateInput | null) => void;
};

type SelectorTriggerProps = {
  dueDate: DueDateInput | null;
};

const SelectorTrigger = React.forwardRef<
  HTMLButtonElement,
  SelectorTriggerProps
>(({ dueDate, ...props }, ref) => {
  if (!dueDate) {
    return (
      <IconButton ref={ref} variant="outline" size="3" {...props}>
        <ClockIcon className="size-4" />
      </IconButton>
    );
  }

  const zonedDate = parseISO(
    [dueDate.date, dueDate.time].filter(Boolean).join("T"),
    { in: tz(dueDate.timeZone) },
  );

  return (
    <Button ref={ref} variant="outline" size="3" {...props}>
      {format(zonedDate, dueDate.time ? "MMM d, yyyy h:mm a" : "MMM d, yyyy")}
    </Button>
  );
});

SelectorTrigger.displayName = "SelectorTrigger";

const TodoDueDateSelector: React.FC<Props> = ({ dueDate, setDueDate }) => {
  return (
    <Popover.Root>
      <Popover.Trigger>
        <SelectorTrigger dueDate={dueDate} />
      </Popover.Trigger>
      <Popover.Content align="end" className="grid w-xs gap-4">
        <DatePicker
          selectedDate={dueDate?.date ?? null}
          setSelectedDate={(date) =>
            setDueDate({
              date,
              time: dueDate?.time ?? null,
              timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            })
          }
        />
        <footer className="grid gap-2">
          <Button
            disabled={dueDate?.date === format(startOfToday(), "yyyy-MM-dd")}
            variant="soft"
            onClick={() =>
              setDueDate({
                date: format(startOfToday(), "yyyy-MM-dd"),
                time: dueDate?.time ?? null,
                timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
              })
            }
          >
            Set to today
          </Button>
          <Button
            variant="soft"
            color="gray"
            disabled={!dueDate}
            onClick={() => setDueDate(null)}
          >
            Clear selection
          </Button>
        </footer>
      </Popover.Content>
    </Popover.Root>
  );
};

export default TodoDueDateSelector;
