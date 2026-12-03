import React, { useState } from "react";
import { useEventListener } from "usehooks-ts";
import { Button, Dialog, Popover, Spinner, TextArea } from "@radix-ui/themes";
import { resizeTextArea } from "@/app/lib/utils";
import { flushSync } from "react-dom";
import { z } from "astro/zod";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ClockIcon, PlusIcon } from "lucide-react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { type DueDateInput, type ListFullFragment } from "@/app/gql.gen";
import useTodoMutations from "../hooks/mutations/use-todo-mutations";
import useMergeRefs from "../hooks/use-merge-refs";
import TodoDueDateSelector from "./todo-due-date-selector";
import { formatDueDate, getZonedDueDate } from "../lib/due-date.utils";
import { useIsMobile } from "../hooks/use-is-mobile";
import ResponsiveDialogContent from "./ui/responsive-dialog-content";
import { ACCENT_COLOR } from "@/lib/constants";

const schema = z.object({
  text: z.string().nonempty("Todo text cannot be empty"),
  dueDate: z
    .object({
      date: z.iso.date(),
      time: z.iso.time({ precision: 0 }).nullish(),
      timeZone: z.string(),
    })
    .nullable(),
});
type Schema = z.infer<typeof schema>;

const DueDateSelectorTrigger = React.forwardRef<
  HTMLButtonElement,
  { dueDate: DueDateInput | null }
>(({ dueDate, ...props }, ref) => {
  return (
    <Button
      ref={ref}
      variant="ghost"
      color={dueDate ? ACCENT_COLOR : "gray"}
      size="1"
      {...props}
    >
      <ClockIcon className="size-3" />
      {dueDate ? formatDueDate(getZonedDueDate(dueDate)) : "Add due date"}
    </Button>
  );
});

const TodoAdder: React.FC<{ list: ListFullFragment }> = ({ list }) => {
  const {
    createTodoMutation: [createTodo, { loading }],
  } = useTodoMutations();

  const { control, handleSubmit, reset } = useForm<Schema>({
    resolver: zodResolver(schema),
    values: { text: "", dueDate: null },
  });

  const inputRef = React.useRef<HTMLTextAreaElement>(null);

  const resetInput = () => {
    flushSync(() => reset());
    resizeTextArea(inputRef.current);
  };

  const onSubmit = handleSubmit(({ text, dueDate }) => {
    createTodo({ variables: { input: { text, listId: list.id, dueDate } } });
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

  const isMobile = useIsMobile();
  const [dueDatePickerOpen, setDueDatePickerOpen] = useState(false);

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

      <div>
        <Controller
          control={control}
          name="dueDate"
          render={({ field }) => {
            if (isMobile) {
              return (
                <Dialog.Root
                  open={dueDatePickerOpen}
                  onOpenChange={setDueDatePickerOpen}
                >
                  <Dialog.Trigger>
                    <DueDateSelectorTrigger dueDate={field.value} />
                  </Dialog.Trigger>
                  <ResponsiveDialogContent
                    hideCloseButton
                    onCloseAutoFocus={() => inputRef.current?.focus()}
                  >
                    <TodoDueDateSelector
                      dueDate={field.value}
                      setDueDate={(value) => {
                        field.onChange(value);
                        setDueDatePickerOpen(false);
                      }}
                    />
                  </ResponsiveDialogContent>
                </Dialog.Root>
              );
            }

            return (
              <Popover.Root
                open={dueDatePickerOpen}
                onOpenChange={setDueDatePickerOpen}
              >
                <Popover.Trigger>
                  <DueDateSelectorTrigger dueDate={field.value} />
                </Popover.Trigger>
                <Popover.Content
                  align="start"
                  className="w-xs"
                  onCloseAutoFocus={(e) => {
                    e.preventDefault();
                    inputRef.current?.focus();
                  }}
                >
                  <TodoDueDateSelector
                    dueDate={field.value}
                    setDueDate={(value) => {
                      field.onChange(value);
                      setDueDatePickerOpen(false);
                    }}
                  />
                </Popover.Content>
              </Popover.Root>
            );
          }}
        />
      </div>
    </form>
  );
};

export default TodoAdder;
