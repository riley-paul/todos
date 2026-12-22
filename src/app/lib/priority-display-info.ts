import type { ThemeProps } from "@radix-ui/themes";
import { ExclamationMarkIcon, type LucideIcon } from "lucide-react";

type PriorityDisplayInfo = {
  text: string;
  color: ThemeProps["accentColor"];
  className: string;
  icon: LucideIcon;
};

export const PRIORITY_DISPLAY_INFO: Record<number, PriorityDisplayInfo> = {
  1: {
    text: "Low",
    color: "grass",
    className: "text-grass-9",
    icon: ExclamationMarkIcon,
  },
  2: {
    text: "Medium",
    color: "amber",
    className: "text-amber-9",
    icon: ExclamationMarkIcon,
  },
  3: {
    text: "High",
    color: "ruby",
    className: "text-ruby-9",
    icon: ExclamationMarkIcon,
  },
};
