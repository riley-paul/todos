import {
  CircleIcon,
  SquareIcon,
  TriangleIcon,
  type LucideIcon,
} from "lucide-react";

type PriorityDisplayInfo = {
  text: string;
  className: string;
  icon: LucideIcon;
};

export const PRIORITY_DISPLAY_INFO: Record<number, PriorityDisplayInfo> = {
  1: {
    text: "Low",
    className: "text-grass-9",
    icon: CircleIcon,
  },
  2: {
    text: "Medium",
    className: "text-amber-9",
    icon: SquareIcon,
  },
  3: {
    text: "High",
    className: "text-red-9",
    icon: TriangleIcon,
  },
};
