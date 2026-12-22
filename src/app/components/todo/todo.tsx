import React, { useEffect, useRef, type RefObject } from "react";
import { useEventListener, useOnClickOutside } from "usehooks-ts";
import UserBubble from "@/app/components/ui/user/user-bubble";
import {
  Checkbox,
  IconButton,
  Text,
  TextArea,
  Tooltip,
} from "@radix-ui/themes";
import { cn } from "@/app/lib/utils";
import { focusInputAtEnd, resizeTextArea } from "@/app/lib/utils";
import TextWithLinks from "../ui/text-with-links";
import TodoMenu from "./todo-menu";
import {
  Link,
  useNavigate,
  useParams,
  useSearch,
} from "@tanstack/react-router";
import { useAtom } from "jotai";
import { editingTodoIdAtom } from "./todos.store";
import { CalendarIcon, ListIcon, SaveIcon } from "lucide-react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { type TodoFragment } from "@/app/gql.gen";
import { useUser } from "@/app/providers/user-provider";

import useTodoMutations from "@/app/hooks/mutations/use-todo-mutations";
import {
  formatDueDate,
  getIsDueDateOverdue,
  getZonedDueDate,
} from "@/app/lib/due-date.utils";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "astro/zod";
import useMergeRefs from "@/app/hooks/use-merge-refs";
import { toast } from "sonner";
import { PRIORITY_DISPLAY_INFO } from "@/app/lib/priority-display-info";

const TodoForm: React.FC<{
  todo: TodoFragment;
  closeForm: () => void;
}> = ({ todo, closeForm }) => {
  const {
    updateTodoMutation: [updateTodo],
  } = useTodoMutations();

  const { handleSubmit, register } = useForm({
    defaultValues: { text: todo.text },
    resolver: zodResolver(
      z.object({ text: z.string().trim().min(1).max(256) }),
    ),
  });

  const textRegister = register("text");
  const ref = useRef<HTMLTextAreaElement>(null);

  const textAreaRef = useMergeRefs(ref, textRegister.ref);

  useEventListener("resize", () => {
    resizeTextArea(ref.current);
  });

  useEffect(() => {
    resizeTextArea(ref.current);
    ref.current?.focus();
  }, []);

  const onSubmit = handleSubmit(
    ({ text }) => {
      updateTodo({
        variables: { todoId: todo.id, input: { text } },
        optimisticResponse: { updateTodo: { ...todo, text } },
      });
      closeForm();
    },
    (errors) => {
      toast.error("Failed to update todo", {
        description: errors.text?.message ?? "Please try again",
      });
    },
  );

  return (
    <form onSubmit={onSubmit} className="flex w-full items-center gap-2">
      <TextArea
        {...textRegister}
        ref={textAreaRef}
        size="2"
        autoFocus
        rows={1}
        className="min-h-min flex-1"
        onChange={(e) => {
          textRegister.onChange(e);
          resizeTextArea(e.target);
        }}
        onFocus={(e) => {
          focusInputAtEnd(e.target);
          resizeTextArea(e.target);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") onSubmit(e);
        }}
      />
      <IconButton
        variant="soft"
        type="submit"
        className="h-auto w-12 self-stretch"
      >
        <SaveIcon className="size-5" />
      </IconButton>
    </form>
  );
};

const VerticalSpacingContainer: React.FC<React.PropsWithChildren> = ({
  children,
}) => (
  <div className="flex h-lh shrink-0 items-center justify-center">
    {children}
  </div>
);

const TodoCheckbox: React.FC<{ todo: TodoFragment }> = ({ todo }) => {
  const {
    updateTodoMutation: [updateTodo],
  } = useTodoMutations();
  return (
    <VerticalSpacingContainer>
      <Checkbox
        size="3"
        variant="soft"
        checked={todo.isCompleted}
        onCheckedChange={(value) => {
          const isCompleted = Boolean(value);
          updateTodo({
            variables: { todoId: todo.id, input: { isCompleted } },
            optimisticResponse: { updateTodo: { ...todo, isCompleted } },
            update: (cache) => {
              const listCacheId = cache.identify({
                __typename: "ListObjectType",
                id: todo.list.id,
              });
              cache.modify({
                id: listCacheId,
                fields: {
                  todoCount: (existingCount) =>
                    isCompleted ? existingCount - 1 : existingCount + 1,
                },
              });
            },
          });
        }}
      />
    </VerticalSpacingContainer>
  );
};

const TodoListBadge: React.FC<{ todo: TodoFragment }> = ({ todo }) => {
  const { listId } = useParams({ strict: false });

  if (todo.list.id === listId) return null;
  return (
    <Text
      asChild
      size="1"
      color="gray"
      className="flex shrink-0 items-center gap-1"
    >
      <Link to="/todos/$listId" params={{ listId: todo.list.id }}>
        <ListIcon className="size-3" />
        {todo.list.name}
      </Link>
    </Text>
  );
};

const TodoDueDateBadge: React.FC<{ todo: TodoFragment }> = ({ todo }) => {
  if (!todo.dueDate) return null;
  const zonedDate = getZonedDueDate(todo.dueDate);
  const isOverdue = !todo.isCompleted && getIsDueDateOverdue(todo.dueDate);
  return (
    <Text
      color={isOverdue ? "red" : "gray"}
      size="1"
      className="flex shrink-0 items-center gap-1"
    >
      <CalendarIcon className="size-3" />
      {formatDueDate(zonedDate)}
    </Text>
  );
};

const TodoPriority: React.FC<{ priority: number }> = ({ priority }) => {
  const priorityDisplayInfo = PRIORITY_DISPLAY_INFO[priority];
  if (!priorityDisplayInfo) return null;

  return (
    <VerticalSpacingContainer>
      <Tooltip content={priorityDisplayInfo.text + " priority"} side="top">
        <priorityDisplayInfo.icon
          className={cn("size-4", priorityDisplayInfo.className)}
        />
      </Tooltip>
    </VerticalSpacingContainer>
  );
};

const TodoAuthorBubble: React.FC<{ todo: TodoFragment }> = ({ todo }) => {
  const user = useUser();

  if (user.id === todo.author.id) return null;
  return (
    <VerticalSpacingContainer>
      <UserBubble user={todo.author} avatarProps={{ size: "1" }} />
    </VerticalSpacingContainer>
  );
};

const Todo: React.FC<{ todo: TodoFragment }> = ({ todo }) => {
  const navigate = useNavigate();

  const [editingTodoId, setEditingTodoId] = useAtom(editingTodoIdAtom);
  const isEditing = editingTodoId === todo.id;

  const ref = useRef<HTMLDivElement>(null);

  const { highlightedTodoId } = useSearch({ strict: false });
  const isHighlighted = highlightedTodoId === todo.id;

  useOnClickOutside(ref as RefObject<HTMLElement>, () => {
    if (isEditing) setEditingTodoId(null);
    if (isHighlighted) navigate({ search: undefined });
  });

  useHotkey(
    "Escape",
    () => {
      if (isEditing) setEditingTodoId(null);
      if (isHighlighted) navigate({ search: undefined });
    },
    { conflictBehavior: "allow" },
  );

  useEffect(() => {
    if (isHighlighted)
      ref.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [isHighlighted]);

  return (
    <div
      ref={ref}
      className={cn(
        (isHighlighted || isEditing) && "bg-accent-3",
        "xs:hover:bg-accent-3 transition-colors ease-in",
        "rounded-3 -mx-3 flex min-h-11 items-center px-3 py-1.5",
      )}
    >
      {isEditing ? (
        <TodoForm todo={todo} closeForm={() => setEditingTodoId(null)} />
      ) : (
        <div className="text-2 flex grow items-start gap-2 leading-relaxed">
          <TodoCheckbox todo={todo} />
          <TodoPriority priority={todo.priority} />
          <div className="grid grow gap-1">
            <div
              onClick={() => setEditingTodoId(todo.id)}
              className={cn(
                "cursor-text",
                todo.isCompleted && "line-through opacity-50",
              )}
            >
              <TextWithLinks text={todo.text} />
            </div>
            <footer className="flex items-center gap-3 empty:hidden">
              <TodoDueDateBadge todo={todo} />
              <TodoListBadge todo={todo} />
            </footer>
          </div>
          <TodoAuthorBubble todo={todo} />
          <VerticalSpacingContainer>
            <TodoMenu todo={todo} />
          </VerticalSpacingContainer>
        </div>
      )}
    </div>
  );
};

export default Todo;
