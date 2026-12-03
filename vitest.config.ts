import { defineConfig } from "vitest/config";
import { createRequire } from "node:module";
import { resolve } from "path";

const src = resolve(import.meta.dirname, "./src");
const require = createRequire(import.meta.url);

export default defineConfig({
  resolve: {
    alias: {
      "@": src,
    },
  },
  test: {
    env: {
      NODE_ENV: "test",
    },
    // Drop graphql-yoga's per-request access logs; errors still print.
    onConsoleLog: (log) => !log.includes("Request processed"),
    projects: [
      {
        extends: true,
        test: {
          name: "app",
          environment: "node",
          include: ["src/**/*.test.{ts,tsx}"],
          exclude: ["src/gql/**"],
        },
      },
      {
        extends: true,
        resolve: {
          alias: [
            { find: "@", replacement: src },
            {
              find: "cloudflare:workers",
              replacement: resolve(src, "test/cloudflare-workers.ts"),
            },
            // graphql ships both ESM and CJS builds. graphql-yoga/pothos load the
            // CJS one, so our code must too, or `instanceof GraphQLError` fails
            // and yoga masks errors thrown from src/gql/errors.ts.
            { find: /^graphql$/, replacement: require.resolve("graphql") },
          ],
        },
        test: {
          name: "gql",
          environment: "node",
          include: ["src/gql/**/*.test.ts"],
          globalSetup: ["./src/test/global-setup.ts"],
          setupFiles: ["./src/test/setup.gql.ts"],
          clearMocks: true,
          // Every file shares test.db, so run them one at a time.
          fileParallelism: false,
        },
      },
    ],
  },
});
