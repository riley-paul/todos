import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import {
  CreateTodoDocument,
  DeleteCompletedTodosDocument,
  UpdateTodoDocument,
} from "@/app/gql.gen";
import * as tables from "@/db/schema";
import { createChannelName } from "@/lib/realtime";
import { testDb } from "@/test/db";
import { provisionFixtures, type Fixtures } from "@/test/fixtures";
import { createGraphqlClient, type GraphqlClient } from "@/test/graphql";
import { batchPublish } from "@/test/mocks/ably";

describe("todo mutations", () => {
  let f: Fixtures;
  let mainClient: GraphqlClient;

  beforeEach(async () => {
    f = await provisionFixtures(testDb);
    mainClient = await createGraphqlClient({ user: f.mainUser });
  });

  describe("createTodo", () => {
    it("creates a todo in a list the user belongs to", async () => {
      const { data, errors } = await mainClient.execute(CreateTodoDocument, {
        input: { listId: f.mainUserUnsharedList.id, text: "Buy milk" },
      });

      expect(errors).toBeUndefined();
      expect(data?.createTodo?.todos.map((t) => t.text)).toContain("Buy milk");

      const rows = await testDb.query.Todo.findMany({
        where: { listId: f.mainUserUnsharedList.id, text: "Buy milk" },
      });
      expect(rows).toHaveLength(1);
      expect(rows[0]?.userId).toBe(f.mainUser.id);
    });

    it("rejects creating a todo in someone else's list", async () => {
      const { data, errors } = await mainClient.execute(CreateTodoDocument, {
        input: { listId: f.outsideUserList.id, text: "Sneaky" },
      });

      expect(errors).toMatchObject([
        {
          message: "You do not have access to this list",
          path: ["createTodo"],
          extensions: { code: "FORBIDDEN" },
        },
      ]);
      expect(data?.createTodo).toBeFalsy();

      const rows = await testDb.query.Todo.findMany({
        where: { text: "Sneaky" },
      });
      expect(rows).toHaveLength(0);
    });

    it("notifies other members of a shared list", async () => {
      const collaborator = await createGraphqlClient({
        user: f.collaboratingUser,
      });

      await mainClient.execute(CreateTodoDocument, {
        input: { listId: f.mainUserSharedList.id, text: "For everyone" },
      });

      expect(batchPublish).toHaveBeenCalledTimes(1);
      expect(batchPublish).toHaveBeenCalledWith({
        channels: [
          createChannelName({
            userId: f.collaboratingUser.id,
            sessionId: collaborator.session!.id,
          }),
        ],
        messages: [{ name: "invalidate", data: [f.mainUserSharedList.id] }],
      });
    });
  });

  describe("updateTodo", () => {
    it("returns NOT_FOUND for a missing todo", async () => {
      const { errors } = await mainClient.execute(UpdateTodoDocument, {
        todoId: "does-not-exist",
        input: { isCompleted: true },
      });

      expect(errors).toMatchObject([
        { message: "Todo not found", extensions: { code: "NOT_FOUND" } },
      ]);
    });
    it("marks a todo as completed", async () => {
      const todo = f.unsharedListTodos.find((t) => !t.isCompleted)!;

      const { data, errors } = await mainClient.execute(UpdateTodoDocument, {
        todoId: todo.id,
        input: { isCompleted: true },
      });

      expect(errors).toBeUndefined();
      expect(data?.updateTodo).toMatchObject({
        id: todo.id,
        isCompleted: true,
      });
    });

    it("rejects moving a todo into a list the user can't access", async () => {
      const todo = f.unsharedListTodos[0]!;

      const { errors } = await mainClient.execute(UpdateTodoDocument, {
        todoId: todo.id,
        input: { listId: f.outsideUserList.id },
      });

      expect(errors).toMatchObject([
        {
          message: "You cannot move to this list",
          path: ["updateTodo"],
          extensions: { code: "FORBIDDEN" },
        },
      ]);
      const row = await testDb.query.Todo.findFirst({
        where: { id: todo.id },
      });
      expect(row?.listId).toBe(f.mainUserUnsharedList.id);
    });
  });

  describe("deleteCompletedTodos", () => {
    it("deletes only completed todos in the list", async () => {
      const listId = f.mainUserUnsharedList.id;

      const { errors } = await mainClient.execute(
        DeleteCompletedTodosDocument,
        { listId },
      );

      expect(errors).toBeUndefined();
      const remaining = await testDb
        .select()
        .from(tables.Todo)
        .where(eq(tables.Todo.listId, listId));
      expect(remaining.every((t) => !t.isCompleted)).toBe(true);
      expect(remaining).toHaveLength(
        f.unsharedListTodos.filter((t) => !t.isCompleted).length,
      );
    });
  });
});
