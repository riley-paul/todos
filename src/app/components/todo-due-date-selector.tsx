import type { DueDateInput } from "../gql.gen";
import type { MenuItem } from "./ui/menu/menu.types";
import DatePicker from "./date-picker/date-picker";
import { XIcon } from "lucide-react";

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
    key: "remove-due-date",
    type: "item",
    icon: <XIcon className="size-4 opacity-70" />,
    text: "Remove due date",
    onClick: () => setDueDate(null),
    disabled: !dueDate,
  },
];
