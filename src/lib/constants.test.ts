import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getListUrl, getTodoUrl } from "./constants";

const ORIGIN = "https://todos.example.com";

beforeEach(() => {
  vi.stubGlobal("window", { location: { origin: ORIGIN } });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("getListUrl", () => {
  it("returns an absolute URL to the list on the current origin", () => {
    expect(getListUrl({ id: "list-1" })).toBe(`${ORIGIN}/todos/list-1`);
  });

  it("uses the current window origin", () => {
    vi.stubGlobal("window", { location: { origin: "http://localhost:4321" } });

    expect(getListUrl({ id: "list-1" })).toBe(
      "http://localhost:4321/todos/list-1",
    );
  });

  it("does not include a query string", () => {
    const url = new URL(getListUrl({ id: "list-1" }));

    expect(url.search).toBe("");
  });
});

describe("getTodoUrl", () => {
  it("returns an absolute URL to the todo's list on the current origin", () => {
    const url = new URL(getTodoUrl({ id: "todo-1", listId: "list-1" }));

    expect(url.origin).toBe(ORIGIN);
    expect(url.pathname).toBe("/todos/list-1");
  });

  it("sets the highlightedTodoId search param to the todo id", () => {
    expect(getTodoUrl({ id: "todo-1", listId: "list-1" })).toBe(
      `${ORIGIN}/todos/list-1?highlightedTodoId=todo-1`,
    );
  });

  it("encodes the todo id in the search param", () => {
    const url = new URL(getTodoUrl({ id: "a b&c", listId: "list-1" }));

    expect(url.searchParams.get("highlightedTodoId")).toBe("a b&c");
  });

  it("uses the current window origin", () => {
    vi.stubGlobal("window", { location: { origin: "http://localhost:4321" } });

    expect(getTodoUrl({ id: "todo-1", listId: "list-1" })).toBe(
      "http://localhost:4321/todos/list-1?highlightedTodoId=todo-1",
    );
  });
});
