import {
  CreateTodoDocument,
  DeleteCompletedTodosDocument,
  DeleteTodoDocument,
  UncheckCompletedTodosDocument,
  UpdateTodoDocument,
  type DueDateInput,
  type ListFullFragment,
  type TodoFragment,
} from "@/app/gql.gen";
import {
  readListFromCache,
  readTodoFromCache,
  removeNullish,
} from "@/app/graphql/utils";
import { useApolloClient, useMutation } from "@apollo/client/react";
import useCurrentUser from "../use-current-user";

function toOptimisticDueDate(dueDate: DueDateInput | null | undefined):
  | (NonNullable<TodoFragment["dueDate"]> & {
      __typename: "TodoDueDateObjectType";
    })
  | null {
  if (!dueDate) return null;
  // __typename is required so Apollo can match the `...TodoDueDate` fragment
  // spread when writing/reading the optimistic result.
  return {
    __typename: "TodoDueDateObjectType",
    date: dueDate.date,
    time: dueDate.time ?? null,
    timeZone: dueDate.timeZone,
  };
}

export default function useTodoMutations() {
  const client = useApolloClient();

  const me = useCurrentUser();
  const createTodoMutation = useMutation(CreateTodoDocument, {
    optimisticResponse: (
      { input: { text, listId, dueDate, priority } },
      { IGNORE },
    ) => {
      const existingList = readListFromCache(client.cache, listId);
      if (!existingList) return IGNORE;

      return {
        __typename: "Mutation",
        createTodo: {
          ...existingList,
          todoCount: existingList.todoCount + 1,
          todos: [
            {
              __typename: "TodoObjectType",
              id: `temp-id-${Math.random()}`,
              text,
              isCompleted: false,
              isAuthor: true,
              author: me,
              listId,
              list: existingList,
              dueDate: toOptimisticDueDate(dueDate),
              priority: priority ?? 0,
              createdAt: new Date().toISOString(),
            },
            ...existingList.todos,
          ],
        },
      };
    },
  });

  const updateTodoMutation = useMutation(UpdateTodoDocument, {
    optimisticResponse: ({ todoId, input }, { IGNORE }) => {
      const todo = readTodoFromCache(client.cache, todoId);
      if (!todo) return IGNORE;

      return {
        __typename: "Mutation",
        updateTodo: {
          ...todo,
          ...removeNullish(input),
          dueDate:
            input.dueDate === undefined
              ? todo.dueDate
              : toOptimisticDueDate(input.dueDate),
        },
      };
    },
  });

  const deleteTodoMutation = useMutation(DeleteTodoDocument, {
    optimisticResponse: {
      deleteTodo: true,
    },
    update: (cache, { data }, { variables: { todoId } = {} }) => {
      if (!data?.deleteTodo || !todoId) return;
      const todo = readTodoFromCache(cache, todoId);
      const listCacheId = cache.identify({
        __typename: "ListObjectType",
        id: todo?.list.id,
      });
      cache.modify<ListFullFragment>({
        id: listCacheId,
        fields: {
          todoCount: (count) => count - 1,
          todos: (existingTodoRefs = [], { readField }) => {
            return existingTodoRefs.filter(
              (ref) => readField("id", ref) !== todoId,
            );
          },
        },
      });
    },
  });

  const deleteCompletedTodosMutation = useMutation(
    DeleteCompletedTodosDocument,
    {
      optimisticResponse: ({ listId }, { IGNORE }) => {
        const existingList = readListFromCache(client.cache, listId);
        if (!existingList) return IGNORE;

        return {
          __typename: "Mutation",
          deleteCompletedTodos: {
            ...existingList,
            todos: existingList.todos.filter((todo) => !todo.isCompleted),
          },
        };
      },
    },
  );

  const uncheckCompletedTodosMutation = useMutation(
    UncheckCompletedTodosDocument,
    {
      optimisticResponse: ({ listId }, { IGNORE }) => {
        const existingList = readListFromCache(client.cache, listId);
        if (!existingList) return IGNORE;

        return {
          __typename: "Mutation",
          uncheckCompletedTodos: {
            ...existingList,
            todoCount: existingList.todos.length,
            todos: existingList.todos.map((todo) => ({
              ...todo,
              isCompleted: false,
            })),
          },
        };
      },
    },
  );

  return {
    createTodoMutation,
    updateTodoMutation,
    deleteTodoMutation,
    deleteCompletedTodosMutation,
    uncheckCompletedTodosMutation,
  };
}
