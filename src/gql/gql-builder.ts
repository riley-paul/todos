import { createDb } from "@/db";
import { env } from "cloudflare:workers";
import SchemaBuilder from "@pothos/core";
import DrizzlePlugin from "@pothos/plugin-drizzle";
import ZodPlugin from "@pothos/plugin-zod";
import { getTableConfig } from "drizzle-orm/sqlite-core";
import relations from "@/db/relations";
import { invalidInput } from "./errors";

type DrizzleRelations = typeof relations;

export type BuilderContext = {
  userId: string;
  sessionId: string;
  env: Env;
  waitUntil: (promise: Promise<unknown>) => void;
};

interface PothosTypes {
  DrizzleRelations: DrizzleRelations;
  Context: BuilderContext;
  DefaultFieldNullability: false;
  DefaultInputFieldRequiredness: true;
}

const db = createDb(env);

export const builder = new SchemaBuilder<PothosTypes>({
  plugins: [DrizzlePlugin, ZodPlugin],
  defaultFieldNullability: false,
  defaultInputFieldRequiredness: true,
  drizzle: {
    client: db,
    getTableConfig,
    relations,
  },
  zod: {
    validationError: (zodError) =>
      invalidInput(zodError.issues.map((issue) => issue.message).join("; ")),
  },
});

builder.queryType({});
builder.mutationType({});

export type Builder = typeof builder;
