import { createApp } from './app';
import { createDb } from './db/client';
import type { EnvBindings, SnapshotQueueMessage } from './env';
import { handleSnapshotQueueMessages } from './jobs/snapshot-consumer';
import { handleScheduledCron } from './jobs/snapshot-cron';
import { createDataProvider } from './providers/provider-factory';

const app = createApp();

export default {
  fetch: app.fetch,

  async scheduled(_controller: ScheduledController, env: EnvBindings, ctx: ExecutionContext) {
    ctx.waitUntil(handleScheduledCron(env));
  },

  async queue(batch: MessageBatch<SnapshotQueueMessage>, env: EnvBindings) {
    const db = createDb(env.DB);
    const provider = createDataProvider(env);
    const payloads = batch.messages.map((m) => m.body);
    await handleSnapshotQueueMessages(db, provider, payloads);
  },
};
