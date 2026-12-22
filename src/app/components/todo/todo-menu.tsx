import { IconButton } from "@radix-ui/themes";
import React, { useState } from "react";
import {
  CalendarIcon,
  CornerDownRightIcon,
  DeleteIcon,
  Edit2Icon,
  EllipsisIcon,
  FlagIcon,
  Link2Icon,
} from "lucide-react";
import { useParams } from "@tanstack/react-router";
import { useAtom } from "jotai";
import type { MenuItem } from "../ui/menu/menu.types";
import { editingTodoIdAtom } from "./todos.store";
import ResponsiveMenu from "../ui/menu/responsive-menu";
import {
  GetListsForChipsDocument,
  type ListFullFragment,
  type TodoFragment,
} from "@/app/gql.gen";
import { useQuery } from "@apollo/client/react";
import useTodoMutations from "@/app/hooks/mutations/use-todo-mutations";
import { toast } from "sonner";
import { todoDueDateMenuItems } from "../todo-due-date-selector";
import { useCopyToClipboard } from "usehooks-ts";
import { getTodoUrl } from "@/lib/constants";
import { todoPriorityMenuItems } from "../todo-priority-selector";

const TodoMenu: React.FC<{ todo: TodoFragment }> = ({ todo }) => {
  const todoId = todo.id;
  const { listId } = useParams({ strict: false });

  const [open, setOpen] = useState(false);

  const {
    deleteTodoMutation: [deleteTodo],
    updateTodoMutation: [updateTodo],
  } = useTodoMutations();

  const { data: { lists = [] } = {} } = useQuery(GetListsForChipsDocument);

  const [_, setEditingTodoId] = useAtom(editingTodoIdAtom);
  const [, copyToClipboard] = useCopyToClipboard();

  const handleMove = (targetListId: string) => {
    updateTodo({
      variables: { todoId, input: { listId: targetListId } },
      update: (cache, { data }, { variables }) => {
        if (!data?.updateTodo) return;

        const oldListCacheId = cache.identify({
          __typename: "ListObjectType",
          id: listId,
        });
        cache.modify<ListFullFragment>({
          id: oldListCacheId,
          fields: {
            todoCount: (count) => count - 1,
            todos: (existingTodoRefs, { readField }) => {
              return existingTodoRefs.filter(
                (ref) => readField("id", ref) !== todoId,
              );
            },
          },
        });
        const newListCacheId = cache.identify({
          __typename: "ListObjectType",
          id: variables?.input.listId,
        });
        cache.modify<ListFullFragment>({
          id: newListCacheId,
          fields: {
            todoCount: (count) => count + 1,
          },
        });
        cache.evict({
          id: newListCacheId,
          fieldName: "todos",
        });
      },
    });
  };

  const handleDelete = () => {
    deleteTodo({ variables: { todoId } });
  };

  const handleEdit = () => {
    setEditingTodoId(todoId);
  };

  const moveMenuItems: MenuItem[] = lists.map((list): MenuItem => ({
    type: "item",
    key: `move-${list.id}`,
    text: list.name,
    onClick: () => handleMove(list.id),
    hide: list.id === listId,
    disabled: list.isPending,
  }));

  const menuItems: MenuItem[] = [
    {
      type: "item",
      key: "edit",
      text: "Edit",
      icon: <Edit2Icon className="size-4 opacity-70" />,
      onClick: handleEdit,
    },
    {
      type: "parent",
      key: "move",
      text: "Move",
      icon: <CornerDownRightIcon className="size-4 opacity-70" />,
      menuItems: moveMenuItems,
    },
    {
      type: "parent",
      key: "due-date",
      text: "Due date",
      icon: <CalendarIcon className="size-4 opacity-70" />,
      menuItems: todoDueDateMenuItems({
        dueDate: todo.dueDate,
        setDueDate: (dueDate) => {
          updateTodo({
            variables: { todoId, input: { dueDate } },
            onCompleted: () => {
              setOpen(false);
              if (dueDate) {
                toast.success("Due date updated");
              } else {
                toast.success("Due date removed");
              }
            },
          });
        },
      }),
    },
    {
      type: "parent",
      key: "priority",
      text: "Priority",
      icon: <FlagIcon className="size-4 opacity-70" />,
      menuItems: todoPriorityMenuItems({
        priority: todo.priority,
        setPriority: (priority) => {
          updateTodo({
            variables: { todoId, input: { priority } },
            optimisticResponse: { updateTodo: { ...todo, priority } },
            onCompleted: () => {
              setOpen(false);
              if (priority) {
                toast.success("Priority updated");
              } else {
                toast.success("Priority removed");
              }
            },
          });
        },
      }),
    },
    {
      type: "separator",
    },
    {
      type: "item",
      key: "copy-link",
      text: "Copy link",
      icon: <Link2Icon className="size-4 opacity-70" />,
      onClick: () => {
        const link = getTodoUrl(todo);
        copyToClipboard(link);
        toast.success("Link copied to clipboard", { description: link });
      },
    },
    {
      type: "separator",
    },
    {
      type: "item",
      key: "delete",
      text: "Delete",
      icon: <DeleteIcon className="size-4 opacity-70" />,
      color: "red",
      onClick: handleDelete,
    },
  ];

  return (
    <ResponsiveMenu
      open={open}
      onOpenChange={setOpen}
      menuItems={menuItems}
      dropdownProps={{ className: "min-w-48", align: "end" }}
    >
      <IconButton size="2" variant="ghost" className="m-0">
        <EllipsisIcon className="size-4" />
      </IconButton>
    </ResponsiveMenu>
  );
};

export default TodoMenu;
