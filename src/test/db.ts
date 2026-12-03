import { createDb } from "@/db";
import * as tables from "@/db/schema";
import { testEnv } from "./env";

export const testDb = createDb(testEnv);

export const resetDb = async () => {
  // Children before parents so foreign keys are never violated.
  await testDb.delete(tables.Todo);
  await testDb.delete(tables.ListUser);
  await testDb.delete(tables.UserSession);
  await testDb.delete(tables.List);
  await testDb.delete(tables.User);
  await testDb.delete(tables.TodoDueDate);
};
