import { Button } from "@radix-ui/themes";
import React from "react";
import type { DueDateInput } from "../gql.gen";
import DatePicker from "./date-picker/date-picker";

import { format, startOfToday } from "date-fns";

type Props = {
  dueDate: DueDateInput | null;
  setDueDate: (dueDate: DueDateInput | null) => void;
};

const TodoDueDateSelector: React.FC<Props> = ({ dueDate, setDueDate }) => {
  return (
    <div className="grid gap-4">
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
    </div>
  );
};

export default TodoDueDateSelector;
