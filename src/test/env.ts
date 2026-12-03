import { parseEnv } from "@/envs";

// Self-contained so tests don't depend on `.dev.vars` (and never touch real services).
// With NODE_ENV=test, `getDbUrl` points every db client at `file:test.db`.
export const testEnv = parseEnv({
  NODE_ENV: "test",
  SITE: "http://localhost:4321",
  DATABASE_URL: "file:test.db",
  GITHUB_CLIENT_ID: "test-github-client-id",
  GITHUB_CLIENT_SECRET: "test-github-client-secret",
  GOOGLE_CLIENT_ID: "test-google-client-id",
  GOOGLE_CLIENT_SECRET: "test-google-client-secret",
  ABLY_API_KEY: "test.key:secret",
  API_KEY: "test-api-key",
});
