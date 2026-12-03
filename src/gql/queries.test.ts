import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import {
  GetListDocument,
  GetListsForChipsDocument,
  GetMeDocument,
  GetTodosDocument,
} from "@/app/gql.gen";
import * as tables from "@/db/schema";
import { testDb } from "@/test/db";
import { provisionFixtures, type Fixtures } from "@/test/fixtures";
import { createGraphqlClient, type GraphqlClient } from "@/test/graphql";

describe("queries", () => {
  let f: Fixtures;
  let mainClient: GraphqlClient;

  beforeEach(async () => {
    f = await provisionFixtures(testDb);
    mainClient = await createGraphqlClient({ user: f.mainUser });
  });

  it("rejects unauthenticated requests", async () => {
    const anonymous = await createGraphqlClient();
    const result = await anonymous.execute(GetMeDocument);
    expect(result.status).toBe(401);
  });

  it("me returns the current user", async () => {
    const { data, errors } = await mainClient.execute(GetMeDocument);
    expect(errors).toBeUndefined();
    expect(data?.me).toMatchObject({
      id: f.mainUser.id,
      email: f.mainUser.email,
    });
  });

  it("todos only returns todos from the user's lists", async () => {
    const { data } = await mainClient.execute(GetTodosDocument);
    const ids = data?.todos.map((t) => t.id).sort();
    const expected = [...f.sharedListTodos, ...f.unsharedListTodos]
      .map((t) => t.id)
      .sort();
    expect(ids).toEqual(expected);
  });

  it("list returns null for a list the user is not a member of", async () => {
    const { data, errors } = await mainClient.execute(GetListDocument, {
      listId: f.outsideUserList.id,
    });
    expect(errors).toBeUndefined();
    expect(data?.list).toBeNull();
  });

  describe("pending invitees", () => {
    let invitee: GraphqlClient;

    beforeEach(async () => {
      invitee = await createGraphqlClient({ user: f.collaboratingUser });
    });

    it("see the pending list in lists", async () => {
      const { data } = await invitee.execute(GetListsForChipsDocument);
      expect(data?.lists).toContainEqual(
        expect.objectContaining({ id: f.outsideUserList.id, isPending: true }),
      );
    });

    it("can load the list for the invite screen, but not its todos", async () => {
      const { data, errors } = await invitee.execute(GetListDocument, {
        listId: f.outsideUserList.id,
      });
      expect(errors).toBeUndefined();
      expect(data?.list).toMatchObject({
        id: f.outsideUserList.id,
        isPending: true,
        todos: [],
      });
    });

    it("don't get the list's todos from the todos query", async () => {
      const { data } = await invitee.execute(GetTodosDocument, {
        listId: f.outsideUserList.id,
      });
      expect(data?.todos).toEqual([]);
    });

    it("see the todos once they accept", async () => {
      await testDb
        .update(tables.ListUser)
        .set({ isPending: false })
        .where(eq(tables.ListUser.id, f.pendingInvite.id));

      const { data } = await invitee.execute(GetListDocument, {
        listId: f.outsideUserList.id,
      });
      expect(data?.list?.todos).toHaveLength(f.outsideListTodos.length);
    });
  });
});
