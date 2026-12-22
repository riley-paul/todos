import { XIcon } from "lucide-react";
import type { MenuItem } from "./ui/menu/menu.types";
import { PRIORITY_DISPLAY_INFO } from "../lib/priority-display-info";
import { cn } from "../lib/utils";

type Props = {
  priority: number;
  setPriority: (priority: number) => void;
};

export const todoPriorityMenuItems = ({
  priority,
  setPriority,
}: Props): MenuItem[] => [
  ...Object.entries(PRIORITY_DISPLAY_INFO).map(
    ([priorityValue, { text, className, icon: Icon }]): MenuItem => ({
      key: `priority-${priorityValue}`,
      type: "item",
      icon: <Icon className={cn("size-4 opacity-70", className)} />,
      text,
      onClick: () => setPriority(parseInt(priorityValue)),
    }),
  ),
  {
    type: "separator",
  },
  {
    key: "remove-priority",
    type: "item",
    icon: <XIcon className="size-4 opacity-70" />,
    text: "Remove priority",
    onClick: () => setPriority(0),
    disabled: priority === 0,
  },
];
