import { createDb } from "@/db";
import { builder } from "../gql-builder";
import { forbidden, notFound } from "../errors";
import { getUserLists } from "../helpers";
import * as tables from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { notifyOtherListUsers } from "@/lib/realtime";
import { get } from "react-hook-form";

const DueDateInput = builder.inputType("DueDateInput", {
  fields: (t) => ({
    date: t.string(),
    timeZone: t.string(),
  }),
});

const CreateTodoInput = builder.inputType("CreateTodoInput", {
  fields: (t) => ({
    text: t.string(),
    listId: t.id(),
    dueDate: t.field({ type: DueDateInput, required: false }),
  }),
});

const UpdateTodoInput = builder.inputType("UpdateTodoInput", {
  fields: (t) => ({
    text: t.string({ required: false }),
    isCompleted: t.boolean({ required: false }),
    listId: t.id({ required: false }),
    dueDate: t.field({ type: DueDateInput, required: false }),
  }),
});

builder.mutationFields((t) => ({
  createTodo: t.drizzleField({
    type: "List",
    args: { input: t.arg({ type: CreateTodoInput }) },
    nullable: true,
    resolve: async (query, _root, { input }, ctx) => {
      const db = createDb(ctx.env);
      const userLists = await getUserLists(ctx);
      if (!userLists.has(input.listId)) {
        throw forbidden("You do not have access to this list");
      }

      const [newTodo] = await db
        .insert(tables.Todo)
        .values({
          text: input.text,
          listId: input.listId,
          userId: ctx.userId,
          dueDate: input.dueDate?.date ?? null,
          dueDateTimeZone: input.dueDate?.timeZone ?? null,
        })
        .returning();

      await notifyOtherListUsers(ctx, newTodo.listId);
      return db.query.List.findFirst(
        query({ where: { id: { eq: newTodo.listId } } }),
      );
    },
  }),

  updateTodo: t.drizzleField({
    type: "Todo",
    args: {
      todoId: t.arg.id(),
      input: t.arg({ type: UpdateTodoInput }),
    },
    nullable: true,
    resolve: async (query, _root, { todoId, input }, ctx) => {
      const db = createDb(ctx.env);
      const todo = await db.query.Todo.findFirst({
        where: { id: { eq: todoId } },
      });
      if (!todo) throw notFound("Todo not found");

      const userLists = await getUserLists(ctx);
      if (!userLists.has(todo.listId)) {
        throw forbidden("You do not have access to this todo");
      }
      if (input.listId && !userLists.has(input.listId)) {
        throw forbidden("You cannot move to this list");
      }

      const getDueDate = () => {
        if (input.dueDate === null) {
          return { dueDate: null, dueDateTimeZone: null };
        }
        if (input.dueDate) {
          return {
            dueDate: input.dueDate.date,
            dueDateTimeZone: input.dueDate.timeZone,
          };
        }
        return {};
      };

      const [updatedTodo] = await db
        .update(tables.Todo)
        .set({
          text: input.text ?? undefined,
          isCompleted: input.isCompleted ?? undefined,
          listId: input.listId ?? undefined,
          ...getDueDate(),
        })
        .where(eq(tables.Todo.id, todoId))
        .returning();

      await notifyOtherListUsers(ctx, [updatedTodo.listId, todo.listId]);
      return db.query.Todo.findFirst(query({ where: { id: { eq: todoId } } }));
    },
  }),

  deleteTodo: t.boolean({
    args: { todoId: t.arg.id() },
    nullable: true,
    resolve: async (_root, { todoId }, ctx) => {
      const db = createDb(ctx.env);
      const todo = await db.query.Todo.findFirst({
        where: { id: { eq: todoId } },
      });
      if (!todo) throw notFound("Todo not found");

      const userLists = await getUserLists(ctx);
      if (!userLists.has(todo.listId)) {
        throw forbidden("You do not have access to this todo");
      }

      await notifyOtherListUsers(ctx, todo.listId);
      await db.delete(tables.Todo).where(eq(tables.Todo.id, todoId));
      return true;
    },
  }),

  deleteCompletedTodos: t.drizzleField({
    type: "List",
    args: { listId: t.arg.id() },
    nullable: true,
    resolve: async (query, _root, { listId }, ctx) => {
      const db = createDb(ctx.env);
      const userLists = await getUserLists(ctx);
      if (!userLists.has(listId)) {
        throw forbidden("You do not have access to this list");
      }

      await db
        .delete(tables.Todo)
        .where(
          and(
            eq(tables.Todo.listId, listId),
            eq(tables.Todo.isCompleted, true),
          ),
        );

      await notifyOtherListUsers(ctx, listId);
      return db.query.List.findFirst(query({ where: { id: { eq: listId } } }));
    },
  }),

  uncheckCompletedTodos: t.drizzleField({
    type: "List",
    args: { listId: t.arg.id() },
    nullable: true,
    resolve: async (query, _root, { listId }, ctx) => {
      const db = createDb(ctx.env);
      const userLists = await getUserLists(ctx);
      if (!userLists.has(listId)) {
        throw forbidden("You do not have access to this list");
      }

      await db
        .update(tables.Todo)
        .set({ isCompleted: false })
        .where(
          and(
            eq(tables.Todo.listId, listId),
            eq(tables.Todo.isCompleted, true),
          ),
        );

      await notifyOtherListUsers(ctx, listId);
      return db.query.List.findFirst(query({ where: { id: { eq: listId } } }));
    },
  }),
}));
