import type { TypedDocumentNode } from "@graphql-typed-document-node/core";
import type { APIContext } from "astro";
import { print, type GraphQLFormattedError } from "graphql";
import * as tables from "@/db/schema";
import type { UserSelect, UserSessionInfo } from "@/lib/types";
import { ALL } from "@/pages/graphql";
import { flushWaitUntil } from "./cloudflare-workers";
import { testDb } from "./db";
import { testEnv } from "./env";

export type GraphqlResult<TData> = {
  status: number;
  data?: TData | null;
  errors?: GraphQLFormattedError[];
};

// Operations without variables get an optional argument; others require it.
type VariablesArg<TVariables> =
  Record<string, never> extends TVariables
    ? [variables?: TVariables]
    : [variables: TVariables];

type ClientOptions = {
  /** Act as this user. A real session row is created for them. */
  user?: UserSelect;
  /** Authenticate with `Authorization: Bearer <token>` instead of a user. */
  bearerToken?: string;
};

/**
 * Sends operations through the real `/graphql` Astro route handler with
 * `locals` populated the same way the middleware does in production.
 */
export const createGraphqlClient = async ({
  user,
  bearerToken,
}: ClientOptions = {}) => {
  let session: UserSessionInfo | null = null;
  if (user) {
    [session] = await testDb
      .insert(tables.UserSession)
      .values({
        userId: user.id,
        expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
      })
      .returning();
  }

  const execute = async <TData, TVariables>(
    document: TypedDocumentNode<TData, TVariables>,
    ...[variables]: VariablesArg<TVariables>
  ): Promise<GraphqlResult<TData>> => {
    const headers = new Headers({ "Content-Type": "application/json" });
    if (bearerToken) headers.set("Authorization", `Bearer ${bearerToken}`);

    const request = new Request(new URL("/graphql", testEnv.SITE), {
      method: "POST",
      headers,
      body: JSON.stringify({ query: print(document), variables }),
    });

    const response = await ALL({
      request,
      locals: { user: user ?? null, session, env: testEnv },
    } as unknown as APIContext);

    await flushWaitUntil();

    const contentType = response.headers.get("Content-Type") ?? "";
    if (!contentType.includes("json")) {
      return {
        status: response.status,
        errors: [{ message: await response.text() }],
      };
    }

    const body = (await response.json()) as Omit<
      GraphqlResult<TData>,
      "status"
    >;
    return { status: response.status, ...body };
  };

  return { user, session, execute };
};

export type GraphqlClient = Awaited<ReturnType<typeof createGraphqlClient>>;
