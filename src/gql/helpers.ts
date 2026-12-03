import { createDb } from "@/db";
import type { BuilderContext } from "./gql-builder";

/**
 * Ids of lists the current user belongs to. Pending invites are excluded
 * unless `includePending` is set, which should only be used where the
 * invitee needs to see the list itself (e.g. to accept or decline).
 */
export const getUserLists = async (
  ctx: BuilderContext,
  { includePending = false }: { includePending?: boolean } = {},
): Promise<Set<string>> => {
  const db = createDb(ctx.env);
  const listUsers = await db.query.ListUser.findMany({
    where: includePending
      ? { userId: ctx.userId }
      : { userId: ctx.userId, isPending: false },
  });
  return new Set(listUsers.map((lu) => lu.listId));
};
