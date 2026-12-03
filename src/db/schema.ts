import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

const id = text("id")
  .primaryKey()
  .$defaultFn(() => crypto.randomUUID());

const userId = text()
  .notNull()
  .references(() => User.id, { onDelete: "cascade" });

const listId = text()
  .notNull()
  .references(() => List.id, { onDelete: "cascade" });

const timeStamps = {
  createdAt: integer({ mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer({ mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdateFn(() => new Date()),
};

export const User = sqliteTable("user", {
  id,
  email: text().notNull().unique(),
  name: text().notNull(),
  avatarUrl: text(),

  googleId: text().unique(),
  githubId: integer().unique(),
  githubUsername: text().unique(),

  settingGroupCompleted: integer({ mode: "boolean" }).notNull().default(true),

  ...timeStamps,
});

export const UserSession = sqliteTable(
  "userSession",
  {
    id,
    userId,
    expiresAt: integer({ mode: "timestamp_ms" }).notNull(),
    ...timeStamps,
  },
  (table) => [index("user_id_idx").on(table.userId)],
);

export const List = sqliteTable("list", {
  id,
  name: text().notNull(),
  ...timeStamps,
});

export const ListUser = sqliteTable("listUser", {
  id,
  userId,
  listId,
  isPending: integer({ mode: "boolean" }).default(true).notNull(),

  order: integer().notNull().default(1_000_000),
  show: integer({ mode: "boolean" }).notNull().default(true),
  ...timeStamps,
});

export const Todo = sqliteTable(
  "todo",
  {
    id,
    userId,
    listId,
    text: text().notNull(),
    isCompleted: integer({ mode: "boolean" }).default(false).notNull(),
    ...timeStamps,
  },
  (table) => [
    index("todo_list_id_idx").on(table.listId),
    index("todo_user_id_idx").on(table.userId),
  ],
);

export const TodoDueDate = sqliteTable(
  "todoDueDate",
  {
    todoId: text()
      .notNull()
      .references(() => Todo.id, { onDelete: "cascade" }),
    date: text().notNull(),
    time: text(),
    timeZone: text().notNull(),
  },
  (table) => [index("todo_due_date_todo_id_idx").on(table.todoId)],
);
