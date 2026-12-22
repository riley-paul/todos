import { createDb } from "@/db";
import { builder } from "../gql-builder";
import { forbidden, notFound } from "../errors";
import { getUserLists } from "../helpers";
import * as tables from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { notifyOtherListUsers } from "@/lib/realtime";
import { z } from "astro/zod";

const DueDateInput = builder.inputType("DueDateInput", {
  fields: (t) => ({
    date: t.string({ validate: { schema: z.iso.date() } }),
    time: t.string({
      required: false,
      validate: { schema: z.iso.time({ precision: 0 }) },
    }),
    timeZone: t.string(),
  }),
});

const CreateTodoInput = builder.inputType("CreateTodoInput", {
  fields: (t) => ({
    text: t.string(),
    listId: t.string(),
    dueDate: t.field({ type: DueDateInput, required: false }),
    priority: t.int({ required: false }),
  }),
});

const UpdateTodoInput = builder.inputType("UpdateTodoInput", {
  fields: (t) => ({
    text: t.string({ required: false }),
    isCompleted: t.boolean({ required: false }),
    listId: t.string({ required: false }),
    dueDate: t.field({ type: DueDateInput, required: false }),
    priority: t.int({ required: false }),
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

      const newTodo = await db.transaction(async (tx) => {
        const [newTodo] = await tx
          .insert(tables.Todo)
          .values({
            text: input.text,
            listId: input.listId,
            priority: input.priority ?? 0,
            userId: ctx.userId,
          })
          .returning();
        if (input.dueDate) {
          await tx.insert(tables.TodoDueDate).values({
            todoId: newTodo.id,
            date: input.dueDate.date,
            time: input.dueDate.time ?? null,
            timeZone: input.dueDate.timeZone,
          });
        }
        return newTodo;
      });

      notifyOtherListUsers(ctx, newTodo.listId);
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

      const todoUpdates = {
        text: input.text ?? undefined,
        isCompleted: input.isCompleted ?? undefined,
        listId: input.listId ?? undefined,
        priority: input.priority ?? undefined,
      };
      const hasTodoUpdates = Object.values(todoUpdates).some(
        (value) => value !== undefined,
      );

      let updatedTodo = todo;
      if (hasTodoUpdates) {
        [updatedTodo] = await db
          .update(tables.Todo)
          .set(todoUpdates)
          .where(eq(tables.Todo.id, todoId))
          .returning();
      }

      if (input.dueDate) {
        await db
          .insert(tables.TodoDueDate)
          .values({
            todoId: todoId,
            date: input.dueDate.date,
            time: input.dueDate.time ?? null,
            timeZone: input.dueDate.timeZone,
          })
          .onConflictDoUpdate({
            target: tables.TodoDueDate.todoId,
            set: {
              date: input.dueDate.date,
              time: input.dueDate.time ?? null,
              timeZone: input.dueDate.timeZone,
            },
          });
      } else if (input.dueDate === null) {
        await db
          .delete(tables.TodoDueDate)
          .where(eq(tables.TodoDueDate.todoId, todoId));
      }

      notifyOtherListUsers(ctx, [updatedTodo.listId, todo.listId]);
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

      await db.delete(tables.Todo).where(eq(tables.Todo.id, todoId));
      notifyOtherListUsers(ctx, todo.listId);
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

      notifyOtherListUsers(ctx, listId);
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

      notifyOtherListUsers(ctx, listId);
      return db.query.List.findFirst(query({ where: { id: { eq: listId } } }));
    },
  }),
}));
