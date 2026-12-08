import { eq } from 'drizzle-orm';
import {
  DEFAULT_ESTIMATE_DISCLAIMER,
  normalizeUsername,
  type BookingPackage,
  type KocMediaKitPublic,
  type MediaKitClaimResult,
} from '@tiktok-intel/shared';
import type { AppDb } from '../db/client';
import { kocMediaKits } from '../db/schema';
import { DomainError } from '../env';
import type { LookupService } from './lookup-service';

export interface UpdateMediaKitInput {
  displayName?: string;
  bio?: string;
  packages: BookingPackage[];
}

export class MediaKitService {
  constructor(
    private readonly db: AppDb,
    private readonly lookupService: LookupService,
  ) {}

  async getPublicMediaKit(rawUsername: string): Promise<KocMediaKitPublic> {
    const username = normalizeUsername(rawUsername);

    const [kit] = await this.db
      .select()
      .from(kocMediaKits)
      .where(eq(kocMediaKits.username, username))
      .limit(1);

    const lookup = await this.lookupService.lookupCreator(username);
    const creator = lookup.creator;

    const verified = kit ? kit.verified === 1 : false;
    const packages = kit ? this.parsePackages(kit.pricingJson) : [];

    // Privacy invariant (Section 3.2 & Section 8):
    // NEVER expose revenue estimate publicly before KOC verifies profile ownership.
    const estimatedMonthlyRevenueVnd = verified ? creator.estimatedMonthlyRevenueVnd : null;

    return {
      id: kit?.id ?? `unclaimed-${username}`,
      username,
      displayName: kit?.displayName || creator.displayName,
      avatarUrl: creator.avatarUrl,
      bio: kit?.bio || creator.bio,
      category: creator.category,
      verified,
      followers: creator.followers,
      avgViews30d: creator.avgViews30d,
      engagementRate: creator.engagementRate,
      estimatedMonthlyRevenueVnd,
      packages,
      updatedAt: kit?.updatedAt ?? creator.estimate.updatedAt,
      estimateDisclaimer: DEFAULT_ESTIMATE_DISCLAIMER,
    };
  }

  async claimOwnership(rawUsername: string, userId: string): Promise<MediaKitClaimResult> {
    const username = normalizeUsername(rawUsername);
    const [existing] = await this.db
      .select()
      .from(kocMediaKits)
      .where(eq(kocMediaKits.username, username))
      .limit(1);

    if (existing && existing.verified === 1 && existing.ownerUserId !== userId) {
      throw new DomainError(
        'FORBIDDEN',
        `Hồ sơ @${username} đã được tài khoản khác xác minh quyền sở hữu.`,
        403,
      );
    }

    const code = `TTI-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
    const now = new Date().toISOString();

    if (existing) {
      await this.db
        .update(kocMediaKits)
        .set({
          ownerUserId: userId,
          verificationCode: code,
          updatedAt: now,
        })
        .where(eq(kocMediaKits.username, username));
    } else {
      const lookup = await this.lookupService.lookupCreator(username);
      await this.db.insert(kocMediaKits).values({
        id: crypto.randomUUID(),
        username,
        ownerUserId: userId,
        verified: 0,
        verificationCode: code,
        displayName: lookup.creator.displayName,
        bio: lookup.creator.bio,
        pricingJson: '[]',
        updatedAt: now,
      });
    }

    return {
      username,
      verificationCode: code,
      instructions: `Dán mã "${code}" vào phần Bio TikTok của @${username} rồi bấm Xác minh.`,
    };
  }

  async verifyOwnership(
    rawUsername: string,
    userId: string,
    overrideBioText?: string,
  ): Promise<KocMediaKitPublic> {
    const username = normalizeUsername(rawUsername);
    const [kit] = await this.db
      .select()
      .from(kocMediaKits)
      .where(eq(kocMediaKits.username, username))
      .limit(1);

    if (!kit || !kit.verificationCode) {
      throw new DomainError(
        'NOT_FOUND',
        `Chưa tạo yêu cầu xác minh cho @${username}.`,
        404,
      );
    }

    if (kit.ownerUserId !== userId) {
      throw new DomainError('FORBIDDEN', 'Bạn không phải người yêu cầu xác minh hồ sơ này.', 403);
    }

    const bioToCheck =
      overrideBioText ?? (await this.lookupService.lookupCreator(username)).creator.bio;

    if (!bioToCheck.includes(kit.verificationCode)) {
      throw new DomainError(
        'VALIDATION_ERROR',
        `Chưa tìm thấy mã xác minh "${kit.verificationCode}" trong Bio của @${username}.`,
        400,
      );
    }

    await this.db
      .update(kocMediaKits)
      .set({
        verified: 1,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(kocMediaKits.username, username));

    return this.getPublicMediaKit(username);
  }

  async updateMediaKit(
    rawUsername: string,
    userId: string,
    input: UpdateMediaKitInput,
  ): Promise<KocMediaKitPublic> {
    const username = normalizeUsername(rawUsername);
    const [kit] = await this.db
      .select()
      .from(kocMediaKits)
      .where(eq(kocMediaKits.username, username))
      .limit(1);

    if (!kit || kit.verified !== 1 || kit.ownerUserId !== userId) {
      throw new DomainError(
        'FORBIDDEN',
        'Chỉ KOC đã xác minh quyền sở hữu mới được chỉnh sửa Media Kit.',
        403,
      );
    }

    await this.db
      .update(kocMediaKits)
      .set({
        displayName: input.displayName ?? kit.displayName,
        bio: input.bio ?? kit.bio,
        pricingJson: JSON.stringify(input.packages),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(kocMediaKits.username, username));

    return this.getPublicMediaKit(username);
  }

  private parsePackages(rawJson: string): BookingPackage[] {
    try {
      const parsed = JSON.parse(rawJson);
      return Array.isArray(parsed) ? (parsed as BookingPackage[]) : [];
    } catch {
      return [];
    }
  }
}
