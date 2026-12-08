import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { createDb } from '../src/db/client';
import { users } from '../src/db/schema';
import type { EnvBindings } from '../src/env';
import { handleSnapshotQueueMessages } from '../src/jobs/snapshot-consumer';
import { MockTiktokDataProvider } from '../src/providers/mock-provider';
import { createInMemoryD1 } from './helpers/in-memory-d1';

async function signHmacHex(payload: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

describe('Products API, Snapshot idempotency, and Payment webhook', () => {
  it('writes product snapshots idempotently and serves ranked products', async () => {
    const d1 = createInMemoryD1();
    const db = createDb(d1);
    const provider = new MockTiktokDataProvider();

    const msg = {
      kind: 'PRODUCT_SNAPSHOT_BATCH' as const,
      categories: ['lam-dep', 'gia-dung'],
      recordedDate: '2026-12-08',
    };

    await handleSnapshotQueueMessages(db, provider, [msg]);
    await handleSnapshotQueueMessages(db, provider, [msg]); // duplicate delivery must be safe

    const app = createApp();
    const env: EnvBindings = { DB: d1, DATA_PROVIDER_MODE: 'mock' };

    const res = await app.request('/api/products?category=lam-dep&sort=revenue', {}, env);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      ok: boolean;
      data: { items: Array<{ productId: string; estimate: { isEstimate: boolean } }> };
    };
    expect(body.ok).toBe(true);
    expect(body.data.items.length).toBe(2);
    expect(body.data.items[0]?.estimate.isEstimate).toBe(true);

    const detailRes = await app.request('/api/products/prod-101', {}, env);
    expect(detailRes.status).toBe(200);
  });

  it('verifies HMAC signature and processes payment webhooks idempotently', async () => {
    const d1 = createInMemoryD1();
    const db = createDb(d1);
    await db.insert(users).values({
      id: 'user-pay-1',
      email: 'pay@example.com',
      googleId: null,
      plan: 'pro',
      createdAt: new Date().toISOString(),
    });

    const app = createApp();
    const secret = 'test-webhook-secret';
    const env: EnvBindings = {
      DB: d1,
      DATA_PROVIDER_MODE: 'mock',
      PAYMENT_WEBHOOK_SECRET: secret,
    };

    const payload = JSON.stringify({
      providerRef: 'SEPAY-9991',
      userId: 'user-pay-1',
      amountVnd: 199000,
      credits: 40,
      status: 'PAID',
    });

    // Reject missing/invalid signature
    const badRes = await app.request(
      '/api/webhooks/payment',
      {
        method: 'POST',
        body: payload,
        headers: { 'Content-Type': 'application/json', 'x-webhook-signature': 'deadbeef' },
      },
      env,
    );
    expect(badRes.status).toBe(401);

    const validSig = await signHmacHex(payload, secret);

    const ok1 = await app.request(
      '/api/webhooks/payment',
      {
        method: 'POST',
        body: payload,
        headers: { 'Content-Type': 'application/json', 'x-webhook-signature': validSig },
      },
      env,
    );
    expect(ok1.status).toBe(200);

    // Replay same webhook -> must NOT double-credit
    const ok2 = await app.request(
      '/api/webhooks/payment',
      {
        method: 'POST',
        body: payload,
        headers: { 'Content-Type': 'application/json', 'x-webhook-signature': validSig },
      },
      env,
    );
    expect(ok2.status).toBe(200);

    const balRes = await app.request(
      '/api/credits/balance',
      { headers: { 'x-user-id': 'user-pay-1' } },
      env,
    );
    const balJson = (await balRes.json()) as {
      ok: boolean;
      data: { availableCredits: number };
    };
    expect(balJson.data.availableCredits).toBe(40);
  });
});
