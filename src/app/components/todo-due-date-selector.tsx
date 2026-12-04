import type { DueDateInput } from "../gql.gen";
import type { MenuItem } from "./ui/menu/menu.types";
import DatePicker from "./date-picker/date-picker";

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
    type: "separator",
  },
  {
    key: "clear-due-date",
    type: "item",
    text: "Clear due date",
    onClick: () => setDueDate(null),
    disabled: !dueDate,
  },
];
