import { Button } from "@radix-ui/themes";
import React from "react";
import type { DueDateInput } from "../gql.gen";
import DatePicker from "./date-picker/date-picker";

import { format, startOfToday } from "date-fns";
import { useIsMobile } from "../hooks/use-is-mobile";
import { cn } from "../lib/utils";

type Props = {
  dueDate: DueDateInput | null;
  setDueDate: (dueDate: DueDateInput | null) => void;
};

const TodoDueDateSelector: React.FC<Props> = ({ dueDate, setDueDate }) => {
  const isMobile = useIsMobile();
  return (
    <div
      className={cn(
        "flex flex-col justify-between gap-8",
        isMobile && "min-h-[70vh]",
      )}
    >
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
          variant="soft"
          size={isMobile ? "3" : "2"}
          color="gray"
          disabled={!dueDate}
          onClick={() => setDueDate(null)}
        >
          Clear selection
        </Button>
        <Button
          disabled={dueDate?.date === format(startOfToday(), "yyyy-MM-dd")}
          variant="soft"
          size={isMobile ? "3" : "2"}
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
      </footer>
    </div>
  );
};

export default TodoDueDateSelector;
