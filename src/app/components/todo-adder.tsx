import React, { useState } from "react";
import { useEventListener } from "usehooks-ts";
import { Button, Link, Spinner, TextArea } from "@radix-ui/themes";
import { resizeTextArea } from "@/app/lib/utils";
import { flushSync } from "react-dom";
import { z } from "astro/zod";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarIcon, FlagIcon, PlusIcon } from "lucide-react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { type ListFullFragment } from "@/app/gql.gen";
import useTodoMutations from "../hooks/mutations/use-todo-mutations";
import useMergeRefs from "../hooks/use-merge-refs";
import { formatDueDate, getZonedDueDate } from "../lib/due-date.utils";
import { ACCENT_COLOR } from "@/lib/constants";
import ResponsiveMenu from "./ui/menu/responsive-menu";
import { todoDueDateMenuItems } from "./todo-due-date-selector";
import { todoPriorityMenuItems } from "./todo-priority-selector";
import { PRIORITY_DISPLAY_INFO } from "../lib/priority-display-info";

const schema = z.object({
  text: z.string().nonempty("Todo text cannot be empty"),
  dueDate: z
    .object({
      date: z.iso.date(),
      time: z.iso.time({ precision: 0 }).nullish(),
      timeZone: z.string(),
    })
    .nullable(),
  priority: z.number().int().min(0).max(3),
});
type Schema = z.infer<typeof schema>;

const TodoAdder: React.FC<{ list: ListFullFragment }> = ({ list }) => {
  const {
    createTodoMutation: [createTodo, { loading }],
  } = useTodoMutations();

  const [dueDatePickerOpen, setDueDatePickerOpen] = useState(false);
  const [priorityPickerOpen, setPriorityPickerOpen] = useState(false);

  const { control, handleSubmit, reset } = useForm<Schema>({
    resolver: zodResolver(schema),
    values: { text: "", dueDate: null, priority: 0 },
  });

  const inputRef = React.useRef<HTMLTextAreaElement>(null);

  const resetInput = () => {
    flushSync(() => reset());
    resizeTextArea(inputRef.current);
  };

  const onSubmit = handleSubmit((data) => {
    createTodo({ variables: { input: { ...data, listId: list.id } } });
    resetInput();
  });

  useEventListener("resize", () => {
    resizeTextArea(inputRef.current);
  });

  useHotkey(
    "Escape",
    () => {
      resetInput();
      inputRef.current?.blur();
    },
    { target: inputRef },
  );

  useHotkey("L", () => inputRef.current?.focus(), { ignoreInputs: true });

  return (
    <form onSubmit={onSubmit} className="grid gap-2">
      <div className="flex gap-2">
        <Controller
          control={control}
          name="text"
          render={({ field }) => {
            const mergedRefs = useMergeRefs(field.ref, inputRef);
            return (
              <div className="grid flex-1 gap-1">
                <TextArea
                  size="3"
                  placeholder="Add a todo..."
                  rows={1}
                  className="min-h-min overflow-hidden"
                  {...field}
                  ref={mergedRefs}
                  onChange={(e) => {
                    field.onChange(e);
                    resizeTextArea(e.target);
                  }}
                  onFocus={(e) => {
                    e.target.select();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      onSubmit();
                    }
                  }}
                />
              </div>
            );
          }}
        />

        <input type="submit" hidden />

        <Button size="3" type="submit" className="px-3 sm:px-5">
          <Spinner loading={loading}>
            <PlusIcon className="size-5" />
          </Spinner>
          <span className="hidden sm:block">Add</span>
        </Button>
      </div>

      <div className="flex gap-3">
        <Controller
          control={control}
          name="dueDate"
          render={({ field }) => (
            <ResponsiveMenu
              open={dueDatePickerOpen}
              onOpenChange={setDueDatePickerOpen}
              menuItems={todoDueDateMenuItems({
                setDueDate: (value) => {
                  field.onChange(value);
                  setDueDatePickerOpen(false);
                },
                dueDate: field.value,
              })}
            >
              <Link
                asChild
                size="1"
                color={field.value ? ACCENT_COLOR : "gray"}
                className="flex items-center gap-1"
              >
                <button>
                  <CalendarIcon className="size-3" />
                  {field.value
                    ? formatDueDate(getZonedDueDate(field.value))
                    : "Add due date"}
                </button>
              </Link>
            </ResponsiveMenu>
          )}
        />
        <Controller
          control={control}
          name="priority"
          render={({ field }) => {
            const displayInfo = PRIORITY_DISPLAY_INFO[field.value];
            return (
              <ResponsiveMenu
                open={priorityPickerOpen}
                onOpenChange={setPriorityPickerOpen}
                menuItems={todoPriorityMenuItems({
                  setPriority: (value) => {
                    field.onChange(value);
                    setPriorityPickerOpen(false);
                  },
                  priority: field.value,
                })}
              >
                <Link
                  asChild
                  size="1"
                  color={displayInfo ? displayInfo.color : "gray"}
                  className="flex items-center gap-1"
                >
                  <button>
                    <FlagIcon className="size-3" />
                    {displayInfo ? displayInfo.text : "Add priority"}
                  </button>
                </Link>
              </ResponsiveMenu>
            );
          }}
        />
      </div>
    </form>
  );
};

export default TodoAdder;
