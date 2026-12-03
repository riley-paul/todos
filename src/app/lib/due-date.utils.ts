import { endOfDay, format, isPast, parseISO } from "date-fns";
import type { DueDateInput, TodoDueDateFragment } from "../gql.gen";
import { tz } from "@date-fns/tz";

type DueDate = DueDateInput | TodoDueDateFragment;

export const getZonedDueDate = (dueDate: DueDate) => {
  return parseISO([dueDate.date, dueDate.time].filter(Boolean).join("T"), {
    in: tz(dueDate.timeZone),
  });
};

export const formatDueDate = (zonedDate: Date) => {
  let formatStr = "MMM d";

  if (zonedDate.getFullYear() !== new Date().getFullYear()) {
    formatStr += ", yyyy";
  }

  if (zonedDate.getHours() !== 0 || zonedDate.getMinutes() !== 0) {
    formatStr += " h:mm a";
  }

  return format(zonedDate, formatStr);
};

export const getIsDueDateOverdue = (dueDate: DueDate) => {
  const zonedDate = getZonedDueDate(dueDate);
  return isPast(dueDate.time ? zonedDate : endOfDay(zonedDate));
};
