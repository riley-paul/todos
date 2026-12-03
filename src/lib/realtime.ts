import { createDb } from "@/db";
import { Rest } from "ably";
import * as tables from "@/db/schema";
import { and, eq, inArray, ne } from "drizzle-orm";
import type { BuilderContext } from "@/gql/gql-builder";

export const createChannelName = (info: {
  userId: string;
  sessionId: string;
}) => {
  return `user:${info.userId}:session:${info.sessionId}`;
};

const createAbly = (env: Env) => {
  return new Rest({ key: env.ABLY_API_KEY, clientId: "server" });
};

const getListIds = (listId: string | string[]) => {
  const array = Array.isArray(listId) ? listId : [listId];
  const unique = [...new Set(array)];
  return unique;
};

type SessionInfo = { userId: string; sessionId: string };

// Notifications run after the response is sent so a slow or failing Ably call
// never delays or fails a mutation whose write already succeeded.
const runInBackground = (
  ctx: BuilderContext,
  description: string,
  task: () => Promise<unknown>,
) => {
  ctx.waitUntil(
    task().catch((error) => {
      console.error(`Failed to ${description}`, error);
    }),
  );
};

const findOtherListSessions = (
  ctx: BuilderContext,
  listIds: string[],
): Promise<SessionInfo[]> => {
  if (listIds.length === 0) return Promise.resolve([]);
  const db = createDb(ctx.env);
  return db
    .selectDistinct({
      userId: tables.ListUser.userId,
      sessionId: tables.UserSession.id,
    })
    .from(tables.ListUser)
    .innerJoin(
      tables.UserSession,
      eq(tables.ListUser.userId, tables.UserSession.userId),
    )
    .where(
      and(
        inArray(tables.ListUser.listId, listIds),
        ne(tables.UserSession.id, ctx.sessionId),
      ),
    );
};

const publishInvalidate = async (
  ctx: BuilderContext,
  sessions: SessionInfo[],
  listIds: string[],
) => {
  if (!sessions.length || !listIds.length) return;

  console.log(`Notifying ${sessions.length} channels`);

  const ably = createAbly(ctx.env);
  await ably.batchPublish({
    channels: sessions.map(createChannelName),
    messages: [{ name: "invalidate", data: listIds }],
  });
};

/**
 * Tells other sessions of the given lists' members to refetch them. Call after
 * the write, so recipients that refetch immediately see the new data.
 */
export function notifyOtherListUsers(
  ctx: BuilderContext,
  listId: string | string[],
) {
  const listIds = getListIds(listId);

  runInBackground(ctx, "notify list users", async () => {
    const sessions = await findOtherListSessions(ctx, listIds);
    await publishInvalidate(ctx, sessions, listIds);
  });
}

/**
 * Like `notifyOtherListUsers`, for writes that remove the memberships used to
 * find recipients (e.g. deleting a list). Resolves recipients now; call the
 * returned function once the write has succeeded.
 */
export async function prepareListNotification(
  ctx: BuilderContext,
  listId: string | string[],
): Promise<() => void> {
  const listIds = getListIds(listId);
  const sessions = await findOtherListSessions(ctx, listIds);

  return () =>
    runInBackground(ctx, "notify list users", () =>
      publishInvalidate(ctx, sessions, listIds),
    );
}
