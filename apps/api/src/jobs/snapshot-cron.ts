import { eq } from 'drizzle-orm';
import { createDb } from '../db/client';
import { kocMediaKits } from '../db/schema';
import type { EnvBindings, SnapshotQueueMessage } from '../env';
import { createDataProvider } from '../providers/provider-factory';
import { handleSnapshotQueueMessages } from './snapshot-consumer';

const DEFAULT_CATEGORIES = ['601450', '600001', '601152', '700437'];
const CATEGORIES_PER_BATCH = 2;
const USERNAMES_PER_BATCH = 10;

export async function handleScheduledCron(env: EnvBindings, recordedDate?: string): Promise<void> {
  const dateStr = recordedDate ?? new Date().toISOString().slice(0, 10);
  const db = createDb(env.DB);
  const messages: SnapshotQueueMessage[] = [];

  for (let i = 0; i < DEFAULT_CATEGORIES.length; i += CATEGORIES_PER_BATCH) {
    messages.push({
      kind: 'PRODUCT_SNAPSHOT_BATCH',
      categories: DEFAULT_CATEGORIES.slice(i, i + CATEGORIES_PER_BATCH),
      recordedDate: dateStr,
    });
  }

  const verifiedKocs = await db
    .select({ username: kocMediaKits.username })
    .from(kocMediaKits)
    .where(eq(kocMediaKits.verified, 1));

  for (let i = 0; i < verifiedKocs.length; i += USERNAMES_PER_BATCH) {
    messages.push({
      kind: 'MEDIA_KIT_REFRESH_BATCH',
      usernames: verifiedKocs.slice(i, i + USERNAMES_PER_BATCH).map((k) => k.username),
      recordedDate: dateStr,
    });
  }

  if (env.SNAPSHOT_QUEUE) {
    await env.SNAPSHOT_QUEUE.sendBatch(messages.map((body) => ({ body })));
    return;
  }

  // Fallback for local single-process runs without Queue binding
  const provider = createDataProvider(env);
  await handleSnapshotQueueMessages(db, provider, messages);
}
