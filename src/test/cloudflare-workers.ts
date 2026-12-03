// Stand-in for the `cloudflare:workers` virtual module, which only exists in the
// Workers runtime. Aliased in vitest.config.ts for the gql test project.
export { testEnv as env } from "./env";

const pending: Promise<unknown>[] = [];

export const waitUntil = (promise: Promise<unknown>) => {
  pending.push(promise);
};

/** Waits for all work passed to `waitUntil`, including work it schedules. */
export const flushWaitUntil = async () => {
  while (pending.length) {
    await Promise.allSettled(pending.splice(0));
  }
};
