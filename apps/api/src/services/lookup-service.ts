import { desc, eq } from 'drizzle-orm';
import {
  normalizeUsername,
  type CreatorLookupResult,
  type CreatorSnapshotPoint,
  type NormalizedCreatorProfile,
} from '@tiktok-intel/shared';
import type { AppDb } from '../db/client';
import { creatorSnapshots, tiktokCache } from '../db/schema';
import type { TiktokDataProvider } from '../providers/types';
import type { CreditService } from './credit-service';

const CREATOR_CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours (Section 5.1)
const STALE_GRACE_MS = 12 * 60 * 60 * 1000; // serve stale up to 24h while revalidating

export interface CacheStore {
  get(key: string): Promise<NormalizedCreatorProfile | null>;
  put(key: string, value: NormalizedCreatorProfile, ttlSeconds: number): Promise<void>;
}

export function createCloudflareCacheStore(): CacheStore {
  return {
    async get(key: string) {
      if (typeof caches === 'undefined') return null;
      const cache = (caches as unknown as { default?: Cache }).default;
      if (!cache) return null;
      const match = await cache.match(new Request(`https://cache.tiktok-intel.internal/${key}`));
      if (!match) return null;
      return (await match.json()) as NormalizedCreatorProfile;
    },
    async put(key: string, value: NormalizedCreatorProfile, ttlSeconds: number) {
      if (typeof caches === 'undefined') return;
      const cache = (caches as unknown as { default?: Cache }).default;
      if (!cache) return;
      const response = new Response(JSON.stringify(value), {
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': `public, max-age=${ttlSeconds}`,
        },
      });
      await cache.put(new Request(`https://cache.tiktok-intel.internal/${key}`), response);
    },
  };
}

export interface LookupOptions {
  userId?: string;
  creditCost?: number;
  requestId?: string;
  waitUntil?: (promise: Promise<unknown>) => void;
}

export class LookupService {
  private readonly inFlight = new Map<string, Promise<NormalizedCreatorProfile>>();

  constructor(
    private readonly db: AppDb,
    private readonly provider: TiktokDataProvider,
    private readonly creditService: CreditService,
    private readonly cacheStore: CacheStore = createCloudflareCacheStore(),
  ) {}

  async lookupCreator(
    rawUsername: string,
    options: LookupOptions = {},
  ): Promise<CreatorLookupResult> {
    const username = normalizeUsername(rawUsername);
    const cacheKey = `creator:${username}`;

    // Layer 1: Edge Cache API
    const edgeHit = await this.cacheStore.get(cacheKey);
    if (edgeHit) {
      const history = await this.getCreatorHistory(username);
      return { creator: edgeHit, history, cacheStatus: 'CACHE_HIT' };
    }

    // Layer 2: D1 tiktok_cache
    const [dbRow] = await this.db
      .select()
      .from(tiktokCache)
      .where(eq(tiktokCache.key, cacheKey))
      .limit(1);

    if (dbRow) {
      const parsed = JSON.parse(dbRow.payload) as NormalizedCreatorProfile;
      const expiresAtMs = Date.parse(dbRow.expiresAt);
      const nowMs = Date.now();

      if (expiresAtMs > nowMs) {
        const remainingSec = Math.max(60, Math.floor((expiresAtMs - nowMs) / 1000));
        await this.cacheStore.put(cacheKey, parsed, remainingSec);
        const history = await this.getCreatorHistory(username);
        return { creator: parsed, history, cacheStatus: 'DB_HIT' };
      }

      // Stale-while-revalidate window (Section 5.2)
      if (expiresAtMs + STALE_GRACE_MS > nowMs) {
        const refreshPromise = this.fetchAndPersistSingleFlight(username, cacheKey, options).catch(
          () => undefined,
        );
        if (options.waitUntil) {
          options.waitUntil(refreshPromise);
        }
        const history = await this.getCreatorHistory(username);
        return { creator: parsed, history, cacheStatus: 'STALE_REVALIDATING' };
      }
    }

    // Layer 3: Live provider with single-flight + credit HOLD/COMMIT/REFUND
    const creator = await this.fetchAndPersistSingleFlight(username, cacheKey, options);
    const history = await this.getCreatorHistory(username);
    return { creator, history, cacheStatus: 'PROVIDER_LIVE' };
  }

  private async fetchAndPersistSingleFlight(
    username: string,
    cacheKey: string,
    options: LookupOptions,
  ): Promise<NormalizedCreatorProfile> {
    const existingFlight = this.inFlight.get(cacheKey);
    if (existingFlight) {
      return existingFlight;
    }

    const work = this.executeProviderFetchWithCredits(username, cacheKey, options).finally(() => {
      this.inFlight.delete(cacheKey);
    });

    this.inFlight.set(cacheKey, work);
    return work;
  }

  private async executeProviderFetchWithCredits(
    username: string,
    cacheKey: string,
    options: LookupOptions,
  ): Promise<NormalizedCreatorProfile> {
    const creditCost = options.creditCost ?? 0;
    let holdId: string | null = null;

    if (options.userId && creditCost > 0) {
      const holdKey = options.requestId
        ? `lookup:${options.userId}:${username}:${options.requestId}`
        : `lookup:${options.userId}:${username}:${crypto.randomUUID()}`;
      const hold = await this.creditService.holdCredit({
        userId: options.userId,
        amount: creditCost,
        idempotencyKey: holdKey,
        refId: cacheKey,
      });
      holdId = hold.id;
    }

    try {
      const result = await this.provider.getCreatorProfile(username);
      const nowIso = new Date().toISOString();
      const expiresAtIso = new Date(Date.now() + CREATOR_CACHE_TTL_MS).toISOString();
      const todayDate = nowIso.slice(0, 10);

      await this.db
        .insert(tiktokCache)
        .values({
          key: cacheKey,
          provider: result.provider,
          payload: JSON.stringify(result.data),
          fetchedAt: nowIso,
          expiresAt: expiresAtIso,
          requestId: result.requestId,
        })
        .onConflictDoUpdate({
          target: tiktokCache.key,
          set: {
            provider: result.provider,
            payload: JSON.stringify(result.data),
            fetchedAt: nowIso,
            expiresAt: expiresAtIso,
            requestId: result.requestId,
          },
        });

      await this.db
        .insert(creatorSnapshots)
        .values({
          username,
          followers: result.data.followers,
          avgViews: result.data.avgViews30d,
          engagementRate: result.data.engagementRate,
          revenueEstimate: result.data.estimatedMonthlyRevenueVnd,
          recordedDate: todayDate,
        })
        .onConflictDoUpdate({
          target: [creatorSnapshots.username, creatorSnapshots.recordedDate],
          set: {
            followers: result.data.followers,
            avgViews: result.data.avgViews30d,
            engagementRate: result.data.engagementRate,
            revenueEstimate: result.data.estimatedMonthlyRevenueVnd,
          },
        });

      await this.cacheStore.put(cacheKey, result.data, Math.floor(CREATOR_CACHE_TTL_MS / 1000));

      if (holdId) {
        await this.creditService.commitHold(holdId);
      }

      return result.data;
    } catch (error) {
      if (holdId) {
        await this.creditService.refundHold(holdId).catch(() => undefined);
      }
      throw error;
    }
  }

  private async getCreatorHistory(username: string): Promise<CreatorSnapshotPoint[]> {
    const rows = await this.db
      .select()
      .from(creatorSnapshots)
      .where(eq(creatorSnapshots.username, username))
      .orderBy(desc(creatorSnapshots.recordedDate))
      .limit(30);

    return rows
      .map((r) => ({
        recordedDate: r.recordedDate,
        followers: r.followers,
        revenueEstimateVnd: r.revenueEstimate,
      }))
      .reverse();
  }
}
