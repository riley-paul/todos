// Stand-in for the `cloudflare:workers` virtual module, which only exists in the
// Workers runtime. Aliased in vitest.config.ts for the gql test project.
export { testEnv as env } from "./env";
