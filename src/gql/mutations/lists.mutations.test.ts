import { beforeEach, describe, expect, it } from "vitest";
import {
  CreateListDocument,
  DeleteListDocument,
  GetListsForChipsDocument,
  UpdateListDocument,
  UpdateListSortShowDocument,
} from "@/app/gql.gen";
import { LIST_SEPARATOR_ID } from "@/lib/constants";
import { createChannelName } from "@/lib/realtime";
import { testDb } from "@/test/db";
import { provisionFixtures, type Fixtures } from "@/test/fixtures";
import { createGraphqlClient, type GraphqlClient } from "@/test/graphql";
import { batchPublish } from "@/test/mocks/ably";

describe("list mutations", () => {
  let f: Fixtures;
  let mainClient: GraphqlClient;

  beforeEach(async () => {
    f = await provisionFixtures(testDb);
    mainClient = await createGraphqlClient({ user: f.mainUser });
  });

  describe("createList", () => {
    it("creates a list with the creator as an accepted member", async () => {
      const { data, errors } = await mainClient.execute(CreateListDocument, {
        input: { name: "Groceries" },
      });

      expect(errors).toBeUndefined();
      expect(data?.createList).toMatchObject({
        name: "Groceries",
        isPending: false,
        todos: [],
        users: [{ isPending: false, user: { id: f.mainUser.id } }],
      });

      const lists = await mainClient.execute(GetListsForChipsDocument);
      expect(lists.data?.lists.map((l) => l.name)).toContain("Groceries");
    });
  });

  describe("updateList", () => {
    it("renames a list the user belongs to", async () => {
      const { data, errors } = await mainClient.execute(UpdateListDocument, {
        listId: f.mainUserSharedList.id,
        input: { name: "Renamed" },
      });

      expect(errors).toBeUndefined();
      expect(data?.updateList?.name).toBe("Renamed");

      const row = await testDb.query.List.findFirst({
        where: { id: f.mainUserSharedList.id },
      });
      expect(row?.name).toBe("Renamed");
    });

    it("notifies other members", async () => {
      const collaborator = await createGraphqlClient({
        user: f.collaboratingUser,
      });

      await mainClient.execute(UpdateListDocument, {
        listId: f.mainUserSharedList.id,
        input: { name: "Renamed" },
      });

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

    it("rejects non-members", async () => {
      const { errors } = await mainClient.execute(UpdateListDocument, {
        listId: f.outsideUserList.id,
        input: { name: "Hijacked" },
      });

      expect(errors).toMatchObject([
        {
          message: "You do not have access to this list",
          extensions: { code: "FORBIDDEN" },
        },
      ]);
      const row = await testDb.query.List.findFirst({
        where: { id: f.outsideUserList.id },
      });
      expect(row?.name).toBe(f.outsideUserList.name);
    });

    it("rejects users whose invite is still pending", async () => {
      const invitee = await createGraphqlClient({ user: f.collaboratingUser });

      const { errors } = await invitee.execute(UpdateListDocument, {
        listId: f.outsideUserList.id,
        input: { name: "Hijacked" },
      });

      expect(errors).toMatchObject([{ extensions: { code: "FORBIDDEN" } }]);
    });

    it("returns NOT_FOUND for a missing list", async () => {
      const { errors } = await mainClient.execute(UpdateListDocument, {
        listId: "does-not-exist",
        input: { name: "Nope" },
      });

      expect(errors).toMatchObject([
        { message: "List not found", extensions: { code: "NOT_FOUND" } },
      ]);
    });
  });

  describe("deleteList", () => {
    it("deletes the list along with its todos and memberships", async () => {
      const listId = f.mainUserSharedList.id;

      const { data, errors } = await mainClient.execute(DeleteListDocument, {
        listId,
      });

      expect(errors).toBeUndefined();
      expect(data?.deleteList).toBe(true);
      expect(
        await testDb.query.List.findFirst({ where: { id: listId } }),
      ).toBeUndefined();
      expect(
        await testDb.query.Todo.findMany({ where: { listId } }),
      ).toHaveLength(0);
      expect(
        await testDb.query.ListUser.findMany({ where: { listId } }),
      ).toHaveLength(0);
    });

    it("notifies other members", async () => {
      const collaborator = await createGraphqlClient({
        user: f.collaboratingUser,
      });

      await mainClient.execute(DeleteListDocument, {
        listId: f.mainUserSharedList.id,
      });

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

    it("rejects non-members", async () => {
      const { errors } = await mainClient.execute(DeleteListDocument, {
        listId: f.outsideUserList.id,
      });

      expect(errors).toMatchObject([{ extensions: { code: "FORBIDDEN" } }]);
      expect(
        await testDb.query.List.findFirst({
          where: { id: f.outsideUserList.id },
        }),
      ).toBeDefined();
    });

    it("returns NOT_FOUND for a missing list", async () => {
      const { errors } = await mainClient.execute(DeleteListDocument, {
        listId: "does-not-exist",
      });

      expect(errors).toMatchObject([{ extensions: { code: "NOT_FOUND" } }]);
    });
  });

  describe("updateListSortShow", () => {
    it("orders lists and hides those after the separator", async () => {
      const { errors } = await mainClient.execute(UpdateListSortShowDocument, {
        listIds: [
          f.mainUserUnsharedList.id,
          LIST_SEPARATOR_ID,
          f.mainUserSharedList.id,
        ],
      });
      expect(errors).toBeUndefined();

      const { data } = await mainClient.execute(GetListsForChipsDocument);
      expect(data?.lists).toMatchObject([
        { id: f.mainUserUnsharedList.id, order: 0, show: true },
        { id: f.mainUserSharedList.id, order: 2, show: false },
      ]);
    });

    it("only changes the current user's ordering", async () => {
      await mainClient.execute(UpdateListSortShowDocument, {
        listIds: [LIST_SEPARATOR_ID, f.mainUserSharedList.id],
      });

      const collaboratorRow = await testDb.query.ListUser.findFirst({
        where: {
          listId: f.mainUserSharedList.id,
          userId: f.collaboratingUser.id,
        },
      });
      expect(collaboratorRow).toMatchObject({ show: true, order: 1_000_000 });
    });

    it("does not return lists the user is not a member of", async () => {
      const { data } = await mainClient.execute(UpdateListSortShowDocument, {
        listIds: [f.mainUserUnsharedList.id, f.outsideUserList.id],
      });

      expect(data?.updateListSortShow.map((l) => l.id)).toEqual([
        f.mainUserUnsharedList.id,
      ]);
    });
  });
});
