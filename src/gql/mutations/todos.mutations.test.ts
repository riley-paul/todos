import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CreateTodoDocument,
  DeleteCompletedTodosDocument,
  DeleteTodoDocument,
  UncheckCompletedTodosDocument,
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

  describe("pending invitees cannot modify the list's todos", () => {
    let invitee: GraphqlClient;
    const forbiddenError = [{ extensions: { code: "FORBIDDEN" } }];

    beforeEach(async () => {
      invitee = await createGraphqlClient({ user: f.collaboratingUser });
    });

    it("createTodo", async () => {
      const { errors } = await invitee.execute(CreateTodoDocument, {
        input: { listId: f.outsideUserList.id, text: "Not yet" },
      });
      expect(errors).toMatchObject(forbiddenError);
    });

    it("updateTodo", async () => {
      const { errors } = await invitee.execute(UpdateTodoDocument, {
        todoId: f.outsideListTodos[0]!.id,
        input: { text: "Edited" },
      });
      expect(errors).toMatchObject(forbiddenError);
    });

    it("updateTodo cannot move a todo into the pending list", async () => {
      const { errors } = await invitee.execute(UpdateTodoDocument, {
        todoId: f.sharedListTodos[0]!.id,
        input: { listId: f.outsideUserList.id },
      });
      expect(errors).toMatchObject(forbiddenError);
    });

    it("deleteTodo", async () => {
      const { errors } = await invitee.execute(DeleteTodoDocument, {
        todoId: f.outsideListTodos[0]!.id,
      });
      expect(errors).toMatchObject(forbiddenError);
    });

    it("deleteCompletedTodos", async () => {
      const { errors } = await invitee.execute(DeleteCompletedTodosDocument, {
        listId: f.outsideUserList.id,
      });
      expect(errors).toMatchObject(forbiddenError);
    });

    it("uncheckCompletedTodos", async () => {
      const { errors } = await invitee.execute(UncheckCompletedTodosDocument, {
        listId: f.outsideUserList.id,
      });
      expect(errors).toMatchObject(forbiddenError);
    });

    afterEach(async () => {
      const rows = await testDb
        .select()
        .from(tables.Todo)
        .where(eq(tables.Todo.listId, f.outsideUserList.id));
      expect(rows).toEqual(
        expect.arrayContaining(
          f.outsideListTodos.map((t) =>
            expect.objectContaining({
              id: t.id,
              text: t.text,
              isCompleted: t.isCompleted,
            }),
          ),
        ),
      );
      expect(rows).toHaveLength(f.outsideListTodos.length);
    });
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

    it("still succeeds when the realtime notification fails", async () => {
      await createGraphqlClient({ user: f.collaboratingUser });
      batchPublish.mockRejectedValueOnce(new Error("Ably is down"));
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});

      const { data, errors } = await mainClient.execute(CreateTodoDocument, {
        input: { listId: f.mainUserSharedList.id, text: "Still saved" },
      });

      expect(errors).toBeUndefined();
      expect(data?.createTodo?.todos.map((t) => t.text)).toContain(
        "Still saved",
      );
      expect(batchPublish).toHaveBeenCalledTimes(1);
      expect(consoleError).toHaveBeenCalledWith(
        "Failed to notify list users",
        expect.any(Error),
      );
      consoleError.mockRestore();
    });

    it("supports adding a due date", async () => {
      const { data, errors } = await mainClient.execute(CreateTodoDocument, {
        input: {
          listId: f.mainUserUnsharedList.id,
          text: "Buy milk",
          dueDate: { date: "2024-01-01", timeZone: "America/New_York" },
        },
      });

      expect(errors).toBeUndefined();
      expect(data?.createTodo?.todos.map((t) => t.text)).toContain("Buy milk");

      const rows = await testDb.query.Todo.findMany({
        where: { listId: f.mainUserUnsharedList.id, text: "Buy milk" },
        with: { dueDate: true },
      });
      expect(rows).toHaveLength(1);
      expect(rows[0]?.dueDate).toMatchObject({
        date: "2024-01-01",
        time: null,
        timeZone: "America/New_York",
      });
    });

    it("supports adding a due date with a time", async () => {
      const { errors } = await mainClient.execute(CreateTodoDocument, {
        input: {
          listId: f.mainUserUnsharedList.id,
          text: "Buy milk",
          dueDate: {
            date: "2024-01-01",
            time: "09:30:00",
            timeZone: "America/New_York",
          },
        },
      });

      expect(errors).toBeUndefined();
      const rows = await testDb.query.Todo.findMany({
        where: { listId: f.mainUserUnsharedList.id, text: "Buy milk" },
        with: { dueDate: true },
      });
      expect(rows[0]?.dueDate).toMatchObject({
        date: "2024-01-01",
        time: "09:30:00",
      });
    });

    it.each([
      {
        case: "a non-ISO date",
        dueDate: { date: "01/01/2024" },
        message: "Invalid ISO date",
      },
      {
        case: "an impossible date",
        dueDate: { date: "2024-13-45" },
        message: "Invalid ISO date",
      },
      {
        case: "an out-of-range time",
        dueDate: { date: "2024-01-01", time: "25:00:00" },
        message: "Invalid ISO time",
      },
      {
        case: "a time with fractional seconds",
        dueDate: { date: "2024-01-01", time: "09:30:00.123" },
        message: "Invalid ISO time",
      },
    ])("rejects a due date with $case", async ({ dueDate, message }) => {
      const { data, errors } = await mainClient.execute(CreateTodoDocument, {
        input: {
          listId: f.mainUserUnsharedList.id,
          text: "Invalid due date",
          dueDate: { timeZone: "America/New_York", ...dueDate },
        },
      });

      expect(errors).toMatchObject([
        {
          message,
          path: ["createTodo"],
          extensions: { code: "INVALID_INPUT" },
        },
      ]);
      expect(data?.createTodo).toBeFalsy();

      const rows = await testDb.query.Todo.findMany({
        where: { text: "Invalid due date" },
      });
      expect(rows).toHaveLength(0);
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

    it("supports updating the due date", async () => {
      const todo = f.unsharedListTodos[0]!;

      const { data, errors } = await mainClient.execute(UpdateTodoDocument, {
        todoId: todo.id,
        input: {
          dueDate: { date: "2024-01-01", timeZone: "America/New_York" },
        },
      });

      expect(errors).toBeUndefined();
      expect(data?.updateTodo).toMatchObject({
        id: todo.id,
        dueDate: {
          date: "2024-01-01",
          time: null,
          timeZone: "America/New_York",
        },
      });
    });

    it("supports removing the due date", async () => {
      const todoDueDate = f.todoDueDates[0]!;

      const { data, errors } = await mainClient.execute(UpdateTodoDocument, {
        todoId: todoDueDate.todoId,
        input: { dueDate: null },
      });

      expect(errors).toBeUndefined();
      expect(data?.updateTodo).toMatchObject({
        id: todoDueDate.todoId,
        dueDate: null,
      });
    });

    it("rejects an invalid due date and leaves the existing one intact", async () => {
      const todoDueDate = f.todoDueDates[0]!;

      const { errors } = await mainClient.execute(UpdateTodoDocument, {
        todoId: todoDueDate.todoId,
        input: {
          dueDate: { date: "not-a-date", timeZone: "America/New_York" },
        },
      });

      expect(errors).toMatchObject([
        {
          message: "Invalid ISO date",
          path: ["updateTodo"],
          extensions: { code: "INVALID_INPUT" },
        },
      ]);
      const row = await testDb.query.TodoDueDate.findFirst({
        where: { todoId: todoDueDate.todoId },
      });
      expect(row).toMatchObject({
        date: todoDueDate.date,
        time: todoDueDate.time,
        timeZone: todoDueDate.timeZone,
      });
    });

    it("maintains a todo's due date if not specified in the update", async () => {
      const todoDueDate = f.todoDueDates[0]!;

      const { data, errors } = await mainClient.execute(UpdateTodoDocument, {
        todoId: todoDueDate.todoId,
        input: { text: "Updated text" },
      });

      expect(errors).toBeUndefined();
      expect(data?.updateTodo).toMatchObject({
        id: todoDueDate.todoId,
        dueDate: {
          date: todoDueDate.date,
          time: todoDueDate.time,
          timeZone: todoDueDate.timeZone,
        },
      });
    });
  });

  describe("deleteCompletedTodos", () => {
    it("deletes only completed todos in the list", async () => {
      const listId = f.mainUserUnsharedList.id;

      const todos = await testDb
        .select()
        .from(tables.Todo)
        .where(eq(tables.Todo.listId, listId));
      expect(todos.every((t) => !t.isCompleted)).toBe(false);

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
