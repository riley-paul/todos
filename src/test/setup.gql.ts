import { beforeEach, vi } from "vitest";
import { resetDb } from "./db";

vi.mock("ably", () => import("./mocks/ably"));

beforeEach(async () => {
  await resetDb();
});
