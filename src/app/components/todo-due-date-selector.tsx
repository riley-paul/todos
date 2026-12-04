import type { DueDateInput } from "../gql.gen";
import DatePicker from "./date-picker/date-picker";

import { format, startOfToday } from "date-fns";
import type { MenuItem } from "./ui/menu/menu.types";

type Props = {
  dueDate: DueDateInput | null;
  setDueDate: (dueDate: DueDateInput | null) => void;
};

export const todoDueDateMenuItems = ({
  dueDate,
  setDueDate,
}: Props): MenuItem[] => [
  {
    key: "due-date-picker",
    type: "custom",
    component: (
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
    ),
  },
  {
    key: "clear-due-date",
    type: "item",
    text: "Clear due date",
    onClick: () => setDueDate(null),
    disabled: !dueDate,
  },
  {
    key: "set-today",
    type: "item",
    text: "Set to today",
    onClick: () =>
      setDueDate({
        date: format(startOfToday(), "yyyy-MM-dd"),
        time: dueDate?.time ?? null,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
    disabled: dueDate?.date === format(startOfToday(), "yyyy-MM-dd"),
  },
];
