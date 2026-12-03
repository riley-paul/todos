import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "../..");
const DB_FILE = "test.db";

// Recreate test.db from the current drizzle schema once per test run.
export default function setup() {
  for (const suffix of ["", "-wal", "-shm", "-journal"]) {
    rmSync(resolve(root, DB_FILE + suffix), { force: true });
  }

  const drizzleKit = resolve(root, "node_modules/.bin/drizzle-kit");
  try {
    execFileSync(
      drizzleKit,
      [
        "push",
        "--dialect=turso",
        "--schema=./src/db/schema.ts",
        `--url=file:${DB_FILE}`,
        "--force",
      ],
      { cwd: root, stdio: "pipe" },
    );
  } catch (error) {
    const { stdout, stderr } = error as { stdout?: Buffer; stderr?: Buffer };
    throw new Error(
      `Failed to push schema to ${DB_FILE}:\n${stdout ?? ""}${stderr ?? ""}`,
    );
  }
}
