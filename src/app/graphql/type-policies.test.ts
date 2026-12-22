import { describe, expect, it } from "vitest";
import { InMemoryCache, gql } from "@apollo/client";
import { compareTodos, typePolicies } from "./type-policies";

const LIST_TODOS = gql`
  query ListTodos {
    list {
      id
      todos {
        id
        priority
        createdAt
      }
    }
  }
`;

const todo = (id: string, priority: number, createdAt: string) => ({
  __typename: "TodoObjectType",
  id,
  priority,
  createdAt,
});

const setup = (todos: ReturnType<typeof todo>[]) => {
  const cache = new InMemoryCache({ typePolicies });
  cache.writeQuery({
    query: LIST_TODOS,
    data: { list: { __typename: "ListObjectType", id: "list-1", todos } },
  });
  const readIds = () =>
    cache
      .readQuery<{ list: { todos: { id: string }[] } }>({ query: LIST_TODOS })
      ?.list.todos.map((t) => t.id);
  return { cache, readIds };
};

describe("compareTodos", () => {
  it("orders by priority desc, then createdAt desc", () => {
    const todos = [
      { id: "a", priority: 0, createdAt: "2026-01-03T00:00:00.000Z" },
      { id: "b", priority: 2, createdAt: "2026-01-01T00:00:00.000Z" },
      { id: "c", priority: 0, createdAt: "2026-01-04T00:00:00.000Z" },
      { id: "d", priority: 2, createdAt: "2026-01-02T00:00:00.000Z" },
    ];
    expect(todos.sort(compareTodos).map((t) => t.id)).toEqual([
      "d",
      "b",
      "c",
      "a",
    ]);
  });
});

describe("ListObjectType.todos read policy", () => {
  it("returns todos in server order regardless of stored order", () => {
    const { readIds } = setup([
      todo("low-old", 0, "2026-01-01T00:00:00.000Z"),
      todo("high", 3, "2026-01-01T00:00:00.000Z"),
      todo("low-new", 0, "2026-01-02T00:00:00.000Z"),
    ]);
    expect(readIds()).toEqual(["high", "low-new", "low-old"]);
  });

  it("re-sorts when a todo's priority changes in the cache", () => {
    const { cache, readIds } = setup([
      todo("a", 2, "2026-01-01T00:00:00.000Z"),
      todo("b", 1, "2026-01-03T00:00:00.000Z"),
      todo("c", 1, "2026-01-02T00:00:00.000Z"),
    ]);
    expect(readIds()).toEqual(["a", "b", "c"]);

    // Lowering "a" to the same priority as "b" and "c" should place it by
    // createdAt (oldest last), not keep its previous position.
    cache.modify({
      id: cache.identify({ __typename: "TodoObjectType", id: "a" }),
      fields: { priority: () => 1 },
    });
    expect(readIds()).toEqual(["b", "c", "a"]);

    cache.modify({
      id: cache.identify({ __typename: "TodoObjectType", id: "c" }),
      fields: { priority: () => 3 },
    });
    expect(readIds()).toEqual(["c", "b", "a"]);
  });
});
