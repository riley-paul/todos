import handler from "@astrojs/cloudflare/entrypoints/server";
import {
  handleUserNotificationsBatch,
  USER_NOTIFICATIONS_QUEUE,
} from "./lib/notifications";

export default {
  fetch: handler.fetch,

  async queue(batch, env) {
    switch (batch.queue) {
      case USER_NOTIFICATIONS_QUEUE:
        return handleUserNotificationsBatch(batch, env);
      default:
        console.error(`Received batch from unknown queue: ${batch.queue}`);
        batch.retryAll();
    }
  },
} satisfies ExportedHandler<Env>;
