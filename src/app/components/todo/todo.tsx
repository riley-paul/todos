import React, { useEffect, useRef, type RefObject } from "react";
import { useEventListener, useOnClickOutside } from "usehooks-ts";
import UserBubble from "@/app/components/ui/user/user-bubble";
import { Checkbox, IconButton, Text, TextArea } from "@radix-ui/themes";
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
import { ClockIcon, ListIcon, SaveIcon } from "lucide-react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { type TodoFragment } from "@/app/gql.gen";
import { useUser } from "@/app/providers/user-provider";

import useTodoMutations from "@/app/hooks/mutations/use-todo-mutations";
import {
  formatDueDate,
  getIsDueDateOverdue,
  getZonedDueDate,
} from "@/app/lib/due-date.utils";

const TodoForm: React.FC<{
  initialValue: string;
  handleSubmit: (value: string) => void;
}> = ({ initialValue, handleSubmit }) => {
  const [value, setValue] = React.useState(initialValue);
  const ref = React.useRef<HTMLTextAreaElement>(null);

  useEventListener("resize", () => {
    resizeTextArea(ref.current);
  });

  React.useEffect(() => {
    resizeTextArea(ref.current);
    ref.current?.focus();
  }, []);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        handleSubmit(value);
      }}
      className="flex w-full items-center gap-2"
    >
      <TextArea
        ref={ref}
        size="2"
        value={value}
        autoFocus
        rows={1}
        className="min-h-min flex-1"
        onChange={(e) => {
          setValue(e.target.value);
          resizeTextArea(e.target);
        }}
        onFocus={(e) => {
          focusInputAtEnd(e.target);
          resizeTextArea(e.target);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            handleSubmit(value);
          }
        }}
      />
      <IconButton
        variant="soft"
        type="submit"
        onClick={() => handleSubmit(value)}
        className="h-auto w-10 self-stretch"
      >
        <SaveIcon className="size-5" />
      </IconButton>
    </form>
  );
};

const VerticalSpacingContainer: React.FC<React.PropsWithChildren> = ({
  children,
}) => (
  <div className="flex h-7 shrink-0 items-center justify-center">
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
        className="size-7"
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
      <ClockIcon className="size-3" />
      {formatDueDate(zonedDate)}
    </Text>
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
  const {
    updateTodoMutation: [updateTodo],
  } = useTodoMutations();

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
        "rounded-3 -mx-3 flex items-start gap-2 px-3 py-1.5",
      )}
    >
      {isEditing ? (
        <TodoForm
          initialValue={todo.text}
          handleSubmit={(text) => {
            updateTodo({
              variables: { todoId: todo.id, input: { text } },
              optimisticResponse: { updateTodo: { ...todo, text } },
            });
            setEditingTodoId(null);
          }}
        />
      ) : (
        <>
          <TodoCheckbox todo={todo} />
          <div className="grid grow gap-1">
            <div
              onClick={() => setEditingTodoId(todo.id)}
              className="flex items-center pt-0.5"
            >
              <Text
                size="2"
                className={cn(
                  todo.isCompleted && "line-through opacity-50",
                  "leading-relaxed",
                )}
              >
                <TextWithLinks text={todo.text} />
              </Text>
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
        </>
      )}
    </div>
  );
};

export default Todo;
