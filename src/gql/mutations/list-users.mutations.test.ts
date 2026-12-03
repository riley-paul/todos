import { beforeEach, describe, expect, it } from "vitest";
import {
  AcceptListInviteDocument,
  InviteUserToListDocument,
  LeaveListDocument,
  RemoveUserFromListDocument,
} from "@/app/gql.gen";
import { createChannelName } from "@/lib/realtime";
import { testDb } from "@/test/db";
import { provisionFixtures, type Fixtures } from "@/test/fixtures";
import { createGraphqlClient, type GraphqlClient } from "@/test/graphql";
import { batchPublish } from "@/test/mocks/ably";

describe("list user mutations", () => {
  let f: Fixtures;
  let mainClient: GraphqlClient;
  let collaboratorClient: GraphqlClient;

  const findMembership = (listId: string, userId: string) =>
    testDb.query.ListUser.findFirst({ where: { listId, userId } });

  beforeEach(async () => {
    f = await provisionFixtures(testDb);
    mainClient = await createGraphqlClient({ user: f.mainUser });
    collaboratorClient = await createGraphqlClient({
      user: f.collaboratingUser,
    });
  });

  describe("acceptListInvite", () => {
    it("accepts a pending invite", async () => {
      const { data, errors } = await collaboratorClient.execute(
        AcceptListInviteDocument,
        { listId: f.outsideUserList.id },
      );

      expect(errors).toBeUndefined();
      expect(data?.acceptListInvite).toMatchObject({
        id: f.outsideUserList.id,
        isPending: false,
        show: true,
      });
      expect(
        await findMembership(f.outsideUserList.id, f.collaboratingUser.id),
      ).toMatchObject({ isPending: false });
    });

    it("notifies the other members", async () => {
      const outsideClient = await createGraphqlClient({ user: f.outsideUser });

      await collaboratorClient.execute(AcceptListInviteDocument, {
        listId: f.outsideUserList.id,
      });

      expect(batchPublish).toHaveBeenCalledWith({
        channels: [
          createChannelName({
            userId: f.outsideUser.id,
            sessionId: outsideClient.session!.id,
          }),
        ],
        messages: [{ name: "invalidate", data: [f.outsideUserList.id] }],
      });
    });

    it("returns NOT_FOUND when there is no invite", async () => {
      const { data, errors } = await mainClient.execute(
        AcceptListInviteDocument,
        { listId: f.outsideUserList.id },
      );

      expect(errors).toMatchObject([
        { message: "Invite not found", extensions: { code: "NOT_FOUND" } },
      ]);
      expect(data?.acceptListInvite).toBeFalsy();
      expect(
        await findMembership(f.outsideUserList.id, f.mainUser.id),
      ).toBeUndefined();
    });
  });

  describe("leaveList", () => {
    it("removes only the current user's membership", async () => {
      const { data, errors } = await collaboratorClient.execute(
        LeaveListDocument,
        { listId: f.mainUserSharedList.id },
      );

      expect(errors).toBeUndefined();
      expect(data?.leaveList).toBe(true);
      expect(
        await findMembership(f.mainUserSharedList.id, f.collaboratingUser.id),
      ).toBeUndefined();
      expect(
        await findMembership(f.mainUserSharedList.id, f.mainUser.id),
      ).toBeDefined();
    });

    it("can decline a pending invite", async () => {
      await collaboratorClient.execute(LeaveListDocument, {
        listId: f.outsideUserList.id,
      });

      expect(
        await findMembership(f.outsideUserList.id, f.collaboratingUser.id),
      ).toBeUndefined();
    });
  });

  describe("inviteUserToList", () => {
    it("creates a pending invite for an existing user", async () => {
      const { data, errors } = await mainClient.execute(
        InviteUserToListDocument,
        { listId: f.mainUserUnsharedList.id, email: f.outsideUser.email },
      );

      expect(errors).toBeUndefined();
      expect(data?.inviteUserToList?.users).toContainEqual(
        expect.objectContaining({
          isPending: true,
          user: expect.objectContaining({ id: f.outsideUser.id }),
        }),
      );
      expect(
        await findMembership(f.mainUserUnsharedList.id, f.outsideUser.id),
      ).toMatchObject({ isPending: true });
    });

    it("rejects non-members", async () => {
      const { errors } = await mainClient.execute(InviteUserToListDocument, {
        listId: f.outsideUserList.id,
        email: f.collaboratingUser.email,
      });

      expect(errors).toMatchObject([
        {
          message: "You are not a member of the list",
          extensions: { code: "FORBIDDEN" },
        },
      ]);
    });

    it("rejects users whose own invite is still pending", async () => {
      const { errors } = await collaboratorClient.execute(
        InviteUserToListDocument,
        { listId: f.outsideUserList.id, email: f.mainUser.email },
      );

      expect(errors).toMatchObject([{ extensions: { code: "FORBIDDEN" } }]);
      expect(
        await findMembership(f.outsideUserList.id, f.mainUser.id),
      ).toBeUndefined();
    });

    it("returns NOT_FOUND for an unknown email", async () => {
      const { errors } = await mainClient.execute(InviteUserToListDocument, {
        listId: f.mainUserSharedList.id,
        email: "nobody@example.com",
      });

      expect(errors).toMatchObject([
        { message: "User not found", extensions: { code: "NOT_FOUND" } },
      ]);
    });

    it("returns CONFLICT when the user is already a member", async () => {
      const { errors } = await mainClient.execute(InviteUserToListDocument, {
        listId: f.mainUserSharedList.id,
        email: f.collaboratingUser.email,
      });

      expect(errors).toMatchObject([
        {
          message: "User is already invited or a member of the list",
          extensions: { code: "CONFLICT" },
        },
      ]);
    });
  });

  describe("removeUserFromList", () => {
    it("removes another member", async () => {
      const membership = await findMembership(
        f.mainUserSharedList.id,
        f.collaboratingUser.id,
      );

      const { data, errors } = await mainClient.execute(
        RemoveUserFromListDocument,
        { listUserId: membership!.id },
      );

      expect(errors).toBeUndefined();
      expect(data?.removeUserFromList?.users.map((u) => u.user.id)).toEqual([
        f.mainUser.id,
      ]);
      expect(
        await findMembership(f.mainUserSharedList.id, f.collaboratingUser.id),
      ).toBeUndefined();
    });

    it("can cancel a pending invite", async () => {
      const outsideClient = await createGraphqlClient({ user: f.outsideUser });

      const { errors } = await outsideClient.execute(
        RemoveUserFromListDocument,
        { listUserId: f.pendingInvite.id },
      );

      expect(errors).toBeUndefined();
      expect(
        await findMembership(f.outsideUserList.id, f.collaboratingUser.id),
      ).toBeUndefined();
    });

    it("rejects non-members", async () => {
      const membership = await findMembership(
        f.mainUserSharedList.id,
        f.collaboratingUser.id,
      );
      const outsideClient = await createGraphqlClient({ user: f.outsideUser });

      const { errors } = await outsideClient.execute(
        RemoveUserFromListDocument,
        { listUserId: membership!.id },
      );

      expect(errors).toMatchObject([
        {
          message: "You are not a member of the list",
          extensions: { code: "FORBIDDEN" },
        },
      ]);
      expect(
        await findMembership(f.mainUserSharedList.id, f.collaboratingUser.id),
      ).toBeDefined();
    });

    it("returns NOT_FOUND for a missing membership", async () => {
      const { errors } = await mainClient.execute(RemoveUserFromListDocument, {
        listUserId: "does-not-exist",
      });

      expect(errors).toMatchObject([
        { message: "Membership not found", extensions: { code: "NOT_FOUND" } },
      ]);
    });
  });
});
