import { vi } from "vitest";

// Replaces the `ably` package in gql tests so realtime notifications are
// recorded instead of sent. Assert on `batchPublish` to verify notifications.
export const batchPublish = vi.fn(async (..._args: unknown[]) => ({}));

export class Rest {
  batchPublish = batchPublish;
  constructor(_options: unknown) {}
}
