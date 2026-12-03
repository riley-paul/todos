import { z } from "astro/zod";

export const USER_NOTIFICATIONS_QUEUE = "user-notifications";

// Queues accept at most 100 messages per `sendBatch` call.
const MAX_SEND_BATCH_SIZE = 100;

export const zPushNotificationMessage = z.object({
  userId: z.string().min(1),
  title: z.string().min(1),
  body: z.string(),
  /** Path or URL to open when the notification is tapped. */
  url: z.string().optional(),
  data: z.record(z.string(), z.string()).optional(),
});

export type PushNotificationMessage = z.infer<typeof zPushNotificationMessage>;

/** Enqueue a single push notification for asynchronous delivery. */
export async function enqueuePushNotification(
  env: Env,
  message: PushNotificationMessage,
) {
  await env.USER_NOTIFICATIONS_QUEUE.send(message, { contentType: "json" });
}

/** Enqueue many push notifications, chunked to respect the Queues batch limit. */
export async function enqueuePushNotifications(
  env: Env,
  messages: PushNotificationMessage[],
) {
  for (let i = 0; i < messages.length; i += MAX_SEND_BATCH_SIZE) {
    const chunk = messages.slice(i, i + MAX_SEND_BATCH_SIZE);
    await env.USER_NOTIFICATIONS_QUEUE.sendBatch(
      chunk.map((body) => ({ body, contentType: "json" })),
    );
  }
}

/**
 * Deliver a push notification to every device registered by the user.
 *
 * TODO: Implement delivery (e.g. Web Push with VAPID keys for the PWA and/or
 * APNs for the iOS app). Throw on transient failures so the message is
 * retried; return normally for permanent failures (e.g. expired device
 * tokens) after cleaning them up.
 */
async function deliverPushNotification(
  _env: Env,
  notification: PushNotificationMessage,
) {
  console.log(
    `[push] Would send "${notification.title}" to user ${notification.userId}`,
  );
}

/** Consumer for the `user-notifications` queue. */
export async function handleUserNotificationsBatch(
  batch: MessageBatch<unknown>,
  env: Env,
) {
  for (const message of batch.messages) {
    const parsed = zPushNotificationMessage.safeParse(message.body);

    if (!parsed.success) {
      // Malformed messages will never succeed, so don't waste retries on them.
      console.error(
        `[push] Dropping invalid message ${message.id}: ${z.prettifyError(parsed.error)}`,
      );
      message.ack();
      continue;
    }

    try {
      await deliverPushNotification(env, parsed.data);
      message.ack();
    } catch (error) {
      console.error(
        `[push] Delivery failed for message ${message.id} (attempt ${message.attempts})`,
        error,
      );
      // Back off exponentially: 10s, 20s, 40s, ...
      message.retry({ delaySeconds: 10 * 2 ** (message.attempts - 1) });
    }
  }
}
