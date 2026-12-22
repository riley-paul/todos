import type { Decorator, Meta, StoryObj } from "@storybook/tanstack-react";
import { ApolloClient, InMemoryCache } from "@apollo/client";
import {
  ApolloProvider,
  useApolloClient,
  useFragment,
} from "@apollo/client/react";
import { MockLink } from "@apollo/client/testing";
import { Text } from "@radix-ui/themes";
import { addDays, format, subDays } from "date-fns";
import { getDefaultStore } from "jotai";
import { useEffect, useMemo } from "react";
import { fn } from "storybook/test";
import {
  DeleteTodoDocument,
  GetListsForChipsDocument,
  GetMeDocument,
  TodoFragmentDoc,
  UpdateTodoDocument,
  type DeleteTodoMutationVariables,
  type GetListsForChipsQuery,
  type GetMeQuery,
  type TodoFragment,
  type UpdateTodoMutationVariables,
} from "@/app/gql.gen";
import { readTodoFromCache } from "@/app/graphql/utils";
import { UserProvider } from "@/app/providers/user-provider";
import type { UserSessionInfo } from "@/lib/types";
import Todo from "./todo";
import { editingTodoIdAtom } from "./todos.store";

// The Apollo cache needs `__typename` on every object to normalize it, but the
// generated fragment types omit it (`skipTypeNameForRoot`), so add it back here.
type WithTypename<T> = T extends (infer U)[]
  ? WithTypename<U>[]
  : T extends object
    ? { [K in keyof T]: WithTypename<T[K]> } & { __typename: string }
    : T;

// --- Fixtures ---------------------------------------------------------------

const currentUser = {
  __typename: "UserObjectType",
  id: "user-1",
  name: "Riley",
  email: "riley@example.com",
  avatarUrl: null,
} satisfies WithTypename<TodoFragment["author"]>;

const collaborator = {
  __typename: "UserObjectType",
  id: "user-2",
  name: "Sam",
  email: "sam@example.com",
  avatarUrl: null,
} satisfies WithTypename<TodoFragment["author"]>;

const userSession: UserSessionInfo = {
  id: "session-1",
  userId: currentUser.id,
  expiresAt: addDays(new Date(), 30),
};

const lists = [
  { id: "list-1", name: "Groceries" },
  { id: "list-2", name: "Chores" },
  { id: "list-3", name: "Work" },
].map((list, index): WithTypename<GetListsForChipsQuery["lists"][number]> => ({
  __typename: "ListObjectType",
  ...list,
  todoCount: 3,
  show: true,
  order: index,
  isPending: false,
  users: [
    {
      __typename: "ListUserObjectType",
      id: `list-user-${index}`,
      isPending: false,
      user: currentUser,
    },
  ],
}));

const toTodoList = ({ id, name }: (typeof lists)[number]) => ({
  __typename: "ListObjectType",
  id,
  name,
});

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

const makeDueDate = (date: Date, time: string | null = null) => ({
  __typename: "TodoDueDateObjectType",
  date: format(date, "yyyy-MM-dd"),
  time,
  timeZone,
});

const makeTodo = (
  overrides: Partial<WithTypename<TodoFragment>> = {},
): WithTypename<TodoFragment> => ({
  __typename: "TodoObjectType",
  id: "todo-1",
  text: "Pick up oat milk and bananas",
  isCompleted: false,
  isAuthor: true,
  author: currentUser,
  listId: lists[0].id,
  list: toTodoList(lists[0]),
  dueDate: null,
  priority: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
  ...overrides,
});

// --- Mocked Apollo client ---------------------------------------------------

const updateTodoSpy = fn().mockName("updateTodo");
const deleteTodoSpy = fn().mockName("deleteTodo");

/**
 * Creates an isolated Apollo client per story. Queries the component tree
 * suspends on (`GetMe`, `GetListsForChips`) are seeded straight into the cache,
 * and mutations are answered by a `MockLink` that echoes back what a server
 * would return so the optimistic UI settles on realistic data.
 */
function createMockClient(todo: TodoFragment) {
  const cache = new InMemoryCache();

  const link = new MockLink(
    [
      {
        request: { query: UpdateTodoDocument, variables: () => true },
        maxUsageCount: Number.POSITIVE_INFINITY,
        result: (variables) => {
          const { todoId, input } = variables as UpdateTodoMutationVariables;
          updateTodoSpy(variables);

          const current = readTodoFromCache(cache, todoId);
          if (!current) return { data: { updateTodo: null } };

          const targetList = lists.find((list) => list.id === input.listId);
          return {
            data: {
              updateTodo: {
                ...current,
                text: input.text ?? current.text,
                isCompleted: input.isCompleted ?? current.isCompleted,
                list: targetList ? toTodoList(targetList) : current.list,
                dueDate:
                  input.dueDate === undefined
                    ? current.dueDate
                    : input.dueDate && {
                        __typename: "TodoDueDateObjectType",
                        date: input.dueDate.date,
                        time: input.dueDate.time ?? null,
                        timeZone: input.dueDate.timeZone,
                      },
              },
            },
          };
        },
      },
      {
        request: { query: DeleteTodoDocument, variables: () => true },
        maxUsageCount: Number.POSITIVE_INFINITY,
        result: (variables) => {
          const { todoId } = variables as DeleteTodoMutationVariables;
          deleteTodoSpy(variables);

          // In the app the todo disappears from its list; here we evict it so
          // the story can show that it was deleted.
          cache.evict({
            id: cache.identify({ __typename: "TodoObjectType", id: todoId }),
          });
          cache.gc();
          return { data: { deleteTodo: true } };
        },
      },
    ],
    { defaultOptions: { delay: 300 } },
  );

  const me: WithTypename<GetMeQuery["me"]> = {
    ...currentUser,
    settingGroupCompleted: false,
  };
  cache.writeQuery({ query: GetMeDocument, data: { me } });
  cache.writeQuery({ query: GetListsForChipsDocument, data: { lists } });
  cache.writeFragment({
    fragment: TodoFragmentDoc,
    fragmentName: "Todo",
    data: todo,
  });

  return new ApolloClient({ cache, link });
}

const withMockedProviders: Decorator = (Story, context) => {
  const { todo } = context.args as { todo: TodoFragment };
  // Only recreate the client when switching stories; arg changes are written
  // to the existing cache by the story's render function.
  const client = useMemo(() => createMockClient(todo), [context.id]);

  return (
    <ApolloProvider client={client}>
      <UserProvider user={currentUser} userSession={userSession}>
        <Story />
      </UserProvider>
    </ApolloProvider>
  );
};

// --- Stories ----------------------------------------------------------------

const meta = {
  title: "Components/Todo",
  component: Todo,
  args: {
    todo: makeTodo(),
  },
  parameters: {
    // Render inside the todo's own list by default, so the list badge is hidden.
    tanstack: {
      router: {
        route: { path: "/todos/$listId" },
        params: { listId: lists[0].id },
      },
    },
  },
  decorators: [withMockedProviders],
  beforeEach: () => {
    getDefaultStore().set(editingTodoIdAtom, null);
  },
  // Read the todo back from the mocked cache so mutations (checking, editing,
  // moving, deleting) are reflected in the story just like in the app.
  render: function Render({ todo }) {
    const client = useApolloClient();

    useEffect(() => {
      client.writeFragment({
        fragment: TodoFragmentDoc,
        fragmentName: "Todo",
        data: todo,
      });
    }, [client, todo]);

    const { data, complete } = useFragment({
      fragment: TodoFragmentDoc,
      fragmentName: "Todo",
      from: { __typename: "TodoObjectType", id: todo.id },
    });

    return (
      <div className="max-w-md px-3">
        {complete ? (
          <Todo todo={data} />
        ) : (
          <Text size="2" color="gray">
            Todo deleted
          </Text>
        )}
      </div>
    );
  },
} satisfies Meta<typeof Todo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Completed: Story = {
  args: {
    todo: makeTodo({ isCompleted: true }),
  },
};

export const WithDueDate: Story = {
  args: {
    todo: makeTodo({ dueDate: makeDueDate(addDays(new Date(), 2)) }),
  },
};

export const WithDueDateAndTime: Story = {
  args: {
    todo: makeTodo({
      dueDate: makeDueDate(addDays(new Date(), 2), "14:30"),
    }),
  },
};

export const Overdue: Story = {
  args: {
    todo: makeTodo({ dueDate: makeDueDate(subDays(new Date(), 3)) }),
  },
};

export const WithLinks: Story = {
  args: {
    todo: makeTodo({
      text: "Read https://tanstack.com/router/latest/docs before the sync",
    }),
  },
};

export const LongText: Story = {
  args: {
    todo: makeTodo({
      text: "Plan the weekend trip: book the campsite, check the weather forecast, pack the tent, sleeping bags, stove, enough snacks for everyone, and remember to charge the headlamps the night before we leave.",
    }),
  },
};

export const CreatedByCollaborator: Story = {
  args: {
    todo: makeTodo({ author: collaborator, isAuthor: false }),
  },
};

/** Outside of the todo's own list (e.g. search results), a badge links to the list. */
export const OutsideItsList: Story = {
  parameters: {
    tanstack: { router: { route: { path: "/" } } },
  },
};

export const Everything: Story = {
  args: {
    todo: makeTodo({
      text: "Send the quarterly report to https://example.com/reports; due date is yesterday at 9am; make sure to include the latest financials and projections.",
      author: collaborator,
      isAuthor: false,
      list: toTodoList(lists[2]),
      dueDate: makeDueDate(subDays(new Date(), 1), "09:00"),
    }),
  },
  parameters: {
    tanstack: { router: { route: { path: "/" } } },
  },
};

export const Editing: Story = {
  beforeEach: () => {
    getDefaultStore().set(editingTodoIdAtom, "todo-1");
  },
};

export const Highlighted: Story = {
  parameters: {
    tanstack: { router: { query: { highlightedTodoId: "todo-1" } } },
  },
};
