import { describe, expect, it, vi } from 'vitest';
import type { NormalizedCreatorProfile } from '@tiktok-intel/shared';
import { createDb } from '../src/db/client';
import { users } from '../src/db/schema';
import { MockTiktokDataProvider } from '../src/providers/mock-provider';
import type { TiktokDataProvider } from '../src/providers/types';
import { CreditService } from '../src/services/credit-service';
import { LookupService, type CacheStore } from '../src/services/lookup-service';
import { MediaKitService } from '../src/services/media-kit-service';
import { createInMemoryD1 } from './helpers/in-memory-d1';

function createMemoryCacheStore(): CacheStore {
  const map = new Map<string, NormalizedCreatorProfile>();
  return {
    async get(key) {
      return map.get(key) ?? null;
    },
    async put(key, value) {
      map.set(key, value);
    },
  };
}

describe('LookupService and MediaKitService', () => {
  it('uses 3-layer cache and only charges credits on live provider fetch', async () => {
    const d1 = createInMemoryD1();
    const db = createDb(d1);
    const userId = 'user-lookup-1';
    await db.insert(users).values({
      id: userId,
      email: 'lookup@example.com',
      googleId: null,
      plan: 'pro',
      createdAt: new Date().toISOString(),
    });

    const creditService = new CreditService(db);
    await creditService.topupIdempotent({
      userId,
      amount: 5,
      idempotencyKey: 'seed-1',
    });

    const mockProvider = new MockTiktokDataProvider();
    const spy = vi.spyOn(mockProvider, 'getCreatorProfile');
    const lookupService = new LookupService(
      db,
      mockProvider,
      creditService,
      createMemoryCacheStore(),
    );

    const first = await lookupService.lookupCreator('@LinhBeauty.VN', {
      userId,
      creditCost: 2,
      requestId: 'req-1',
    });
    expect(first.cacheStatus).toBe('PROVIDER_LIVE');
    expect(spy).toHaveBeenCalledTimes(1);
    expect((await creditService.getBalance(userId)).availableCredits).toBe(3);

    const second = await lookupService.lookupCreator('linhbeauty.vn', {
      userId,
      creditCost: 2,
      requestId: 'req-2',
    });
    expect(second.cacheStatus).toBe('CACHE_HIT');
    expect(spy).toHaveBeenCalledTimes(1);
    expect((await creditService.getBalance(userId)).availableCredits).toBe(3);
  });

  it('refunds held credits if the provider fails', async () => {
    const d1 = createInMemoryD1();
    const db = createDb(d1);
    const userId = 'user-fail-1';
    await db.insert(users).values({
      id: userId,
      email: 'fail@example.com',
      googleId: null,
      plan: 'free',
      createdAt: new Date().toISOString(),
    });

    const creditService = new CreditService(db);
    await creditService.topupIdempotent({ userId, amount: 5, idempotencyKey: 'seed-2' });

    const failingProvider: TiktokDataProvider = {
      name: 'TIKTODAY',
      async getTopProducts() {
        throw new Error('upstream down');
      },
      async getCreatorProfile() {
        throw new Error('upstream down');
      },
      async healthCheck() {
        return { ok: false, provider: 'TIKTODAY' };
      },
    };

    const lookupService = new LookupService(
      db,
      failingProvider,
      creditService,
      createMemoryCacheStore(),
    );

    await expect(
      lookupService.lookupCreator('someone', { userId, creditCost: 3, requestId: 'req-fail' }),
    ).rejects.toThrow('upstream down');

    const balance = await creditService.getBalance(userId);
    expect(balance.availableCredits).toBe(5);
    expect(balance.heldCredits).toBe(0);
  });

  it('hides estimated revenue on public Media Kit until KOC verifies ownership', async () => {
    const d1 = createInMemoryD1();
    const db = createDb(d1);
    const kocUserId = 'koc-owner-1';
    await db.insert(users).values({
      id: kocUserId,
      email: 'koc@example.com',
      googleId: null,
      plan: 'free',
      createdAt: new Date().toISOString(),
    });

    const creditService = new CreditService(db);
    const lookupService = new LookupService(
      db,
      new MockTiktokDataProvider(),
      creditService,
      createMemoryCacheStore(),
    );
    const mediaKitService = new MediaKitService(db, lookupService);

    const beforeVerify = await mediaKitService.getPublicMediaKit('minhgiadung');
    expect(beforeVerify.verified).toBe(false);
    expect(beforeVerify.estimatedMonthlyRevenueVnd).toBeNull();

    const claim = await mediaKitService.claimOwnership('minhgiadung', kocUserId);
    expect(claim.verificationCode).toMatch(/^TTI-/);

    const afterVerify = await mediaKitService.verifyOwnership(
      'minhgiadung',
      kocUserId,
      `Bio mới của Minh ${claim.verificationCode}`,
    );
    expect(afterVerify.verified).toBe(true);
    expect(afterVerify.estimatedMonthlyRevenueVnd).toBeTypeOf('number');
    expect(afterVerify.estimatedMonthlyRevenueVnd).toBeGreaterThan(0);
  });
});
