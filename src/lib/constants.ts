import type { ShallowListFragment, TodoFragment } from "@/app/gql.gen";

export const ACCENT_COLOR = "teal" as const;
export const LIST_SEPARATOR_ID = "hidden-list-separator";

export const getListUrl = (list: Pick<ShallowListFragment, "id">) => {
  const url = new URL(`/todos/${list.id}`, window.location.origin);
  return url.toString();
};

export const getTodoUrl = (todo: Pick<TodoFragment, "id" | "listId">) => {
  const url = new URL(`/todos/${todo.listId}`, window.location.origin);
  url.searchParams.set("highlightedTodoId", todo.id);
  return url.toString();
};
