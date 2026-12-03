import { defineConfig } from "vitest/config";
import { resolve } from "path";

const src = resolve(__dirname, "./src");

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
          alias: {
            "@": src,
            "cloudflare:workers": resolve(src, "test/cloudflare-workers.ts"),
          },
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
