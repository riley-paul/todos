import type { Reference, StoreObject, TypePolicies } from "@apollo/client";

type SortableTodo = { priority: number; createdAt: string };

// Must match the orderBy of the List.todos relation in src/gql/objects.ts:
// priority desc, then createdAt desc.
export const compareTodos = (a: SortableTodo, b: SortableTodo): number => {
  if (a.priority !== b.priority) return b.priority - a.priority;
  if (a.createdAt === b.createdAt) return 0;
  return a.createdAt < b.createdAt ? 1 : -1;
};

export const typePolicies: TypePolicies = {
  ListObjectType: {
    fields: {
      todos: {
        // Re-sort on read so optimistic priority changes and newly created
        // todos land in the same position the server would put them, without
        // waiting for a refetch.
        read(existing: readonly (Reference | StoreObject)[] | undefined, {
          readField,
        }) {
          if (!existing) return existing;
          const toSortable = (todo: Reference | StoreObject): SortableTodo => ({
            priority: readField<number>("priority", todo) ?? 0,
            createdAt: readField<string>("createdAt", todo) ?? "",
          });
          return [...existing].sort((a, b) =>
            compareTodos(toSortable(a), toSortable(b)),
          );
        },
      },
    },
  },
};
