import {
  DEFAULT_ESTIMATE_DISCLAIMER,
  normalizeUsername,
  type NormalizedCreatorProfile,
  type NormalizedProduct,
} from '@tiktok-intel/shared';
import { DomainError } from '../env';
import type { ProviderResult, TiktokDataProvider } from './types';

interface TikTodayConfig {
  baseUrl: string;
  apiKey: string;
  fetcher?: typeof fetch;
}

interface TikTodayEnvelope<T> {
  code: string;
  message: string;
  data: T;
  request_id?: string;
}

const TIKTODAY_CATEGORY_NAMES: Record<string, string> = {
  '601450': 'Chăm sóc sắc đẹp & chăm sóc cá nhân',
  '600001': 'Đồ gia dụng',
  '600024': 'Đồ dùng nhà bếp',
  '600942': 'Thiết bị gia dụng',
  '601152': 'Trang phục nữ & đồ lót',
  '824328': 'Trang phục nam & đồ lót',
  '700437': 'Đồ ăn & đồ uống',
  '700645': 'Sức khoẻ',
  '601739': 'Điện thoại & đồ điện tử',
  '605248': 'Phụ kiện thời trang',
};

const LEGACY_CATEGORY_TO_TIKTODAY: Record<string, string> = {
  'lam-dep': '601450',
  'gia-dung': '600001',
  'thoi-trang': '601152',
  'thuc-pham': '700437',
};

/**
 * TikToday OpenAPI v1 adapter (`https://openapi.tiktoday.vn`).
 * Normalizes raw TikToday JSON inside the provider boundary so services
 * and UI never couple to upstream field names.
 */
export class TikTodayDataProvider implements TiktokDataProvider {
  readonly name = 'TIKTODAY' as const;
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly fetcher: typeof fetch;

  constructor(config: TikTodayConfig) {
    if (!config.apiKey) {
      throw new DomainError(
        'PROVIDER_UNAVAILABLE',
        'Thiếu TIKTODAY_API_KEY để gọi nguồn dữ liệu TikToday.',
        503,
      );
    }
    this.baseUrl = (config.baseUrl || 'https://openapi.tiktoday.vn').replace(/\/+$/, '');
    this.apiKey = config.apiKey;
    // Wrap global `fetch` so Cloudflare Workers does not lose `globalThis` binding (Illegal invocation).
    this.fetcher = config.fetcher ?? ((input, init) => fetch(input, init));
  }

  private async request<T>(path: string): Promise<{
    envelope: TikTodayEnvelope<T>;
    requestId: string | null;
    quotaRemaining: string | null;
    rateRemaining: string | null;
  }> {
    const res = await this.fetcher(`${this.baseUrl}${path}`, {
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        Accept: 'application/json',
      },
    });

    const quotaRemaining = res.headers.get('x-quota-remaining');
    const rateRemaining = res.headers.get('x-ratelimit-remaining');

    let envelope: TikTodayEnvelope<T> | null = null;
    try {
      envelope = (await res.json()) as TikTodayEnvelope<T>;
    } catch {
      envelope = null;
    }

    const requestId = envelope?.request_id ?? res.headers.get('x-request-id');

    if (res.status === 404) {
      throw new DomainError(
        'NOT_FOUND',
        envelope?.message ?? 'Không tìm thấy dữ liệu trên TikToday.',
        404,
        { code: envelope?.code, requestId },
      );
    }

    if (res.status === 429) {
      throw new DomainError(
        'PROVIDER_UNAVAILABLE',
        envelope?.code === 'QUOTA_EXCEEDED'
          ? 'Tài khoản TikToday đã hết quota.'
          : 'Đang chạm giới hạn tốc độ gọi TikToday, vui lòng thử lại sau.',
        429,
        { code: envelope?.code, requestId, retryAfter: res.headers.get('retry-after') },
      );
    }

    if (!res.ok || !envelope || envelope.code !== 'OK') {
      throw new DomainError(
        'PROVIDER_UNAVAILABLE',
        `TikToday API lỗi HTTP ${res.status}: ${envelope?.message ?? 'Không xác định'}`,
        502,
        { status: res.status, code: envelope?.code, requestId },
      );
    }

    return { envelope, requestId, quotaRemaining, rateRemaining };
  }

  async getTopProducts(
    categoryId: string,
    limit: number,
  ): Promise<ProviderResult<NormalizedProduct[]>> {
    type RawProductInsights = {
      total: number;
      items: Array<{
        product_id: string;
        title?: string;
        price?: number;
        sold_count?: number;
        revenue?: number;
        commission_rate?: number;
        rating?: number;
        review_count?: number;
        shop?: {
          seller_id?: string;
          name?: string;
        } | null;
      }>;
    };

    const resolvedCategory = LEGACY_CATEGORY_TO_TIKTODAY[categoryId] ?? categoryId;
    // TikToday `/product/v1/products/insights` caps `limit` at 10 per request.
    const safeLimit = Math.min(Math.max(1, limit), 10);
    const params = new URLSearchParams({
      sort: 'revenue',
      limit: String(safeLimit),
    });
    if (resolvedCategory && resolvedCategory !== 'all') {
      params.set('category_id', resolvedCategory);
    }

    const { envelope, requestId } = await this.request<RawProductInsights>(
      `/product/v1/products/insights?${params.toString()}`,
    );

    const now = new Date().toISOString();
    const categoryName =
      TIKTODAY_CATEGORY_NAMES[resolvedCategory] ??
      (resolvedCategory === 'all' ? 'Tất cả ngành hàng' : resolvedCategory);

    const items: NormalizedProduct[] = (envelope.data?.items ?? []).map((item) => ({
      productId: item.product_id,
      categoryId: resolvedCategory === 'all' ? '601450' : resolvedCategory,
      categoryName,
      name: item.title ?? item.product_id,
      shopName: item.shop?.name ?? 'TikTok Shop',
      priceVnd: Math.round(item.price ?? 0),
      commissionRate: Number(((item.commission_rate ?? 0) / 100).toFixed(4)),
      revenueEstimateVnd: Math.round(item.revenue ?? 0),
      salesCount: Math.round(item.sold_count ?? 0),
      activeKocCount: 0,
      estimate: {
        isEstimate: true,
        updatedAt: now,
        source: this.name,
        disclaimer: `${DEFAULT_ESTIMATE_DISCLAIMER} Dữ liệu: TikToday.`,
      },
    }));

    return { data: items, provider: this.name, requestId };
  }

  async getCreatorProfile(
    rawUsername: string,
  ): Promise<ProviderResult<NormalizedCreatorProfile>> {
    const username = normalizeUsername(rawUsername);

    type RawCreatorInsights = {
      handle?: string;
      nickname?: string;
      avatar_url?: string | null;
      bio?: string | null;
      follower_count?: number;
      heart_count?: number;
      category_ids?: string[];
      gmv?: number | null;
      units_sold?: number | null;
      er_rate?: number | null;
      video_median_views?: number | null;
      category_shares?: Array<{ category_id?: string; name?: string | null; share?: number }>;
    };

    try {
      const { envelope, requestId } = await this.request<RawCreatorInsights>(
        `/creator/v1/creators/${encodeURIComponent(username)}/insights`,
      );
      const d = envelope.data;
      const now = new Date().toISOString();
      const firstCategory =
        d.category_shares?.[0]?.name ||
        (d.category_ids?.[0] ? TIKTODAY_CATEGORY_NAMES[d.category_ids[0]] : undefined) ||
        'TikTok Shop VN';
      const gmv = Math.round(d.gmv ?? 0);

      return {
        data: {
          username: normalizeUsername(d.handle ?? username),
          displayName: d.nickname || `@${username}`,
          avatarUrl:
            d.avatar_url ||
            `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(username)}`,
          bio: d.bio ?? '',
          category: firstCategory,
          followers: d.follower_count ?? 0,
          followingCount: 0,
          totalLikes: d.heart_count ?? 0,
          avgViews30d: d.video_median_views ?? 0,
          engagementRate: Number((d.er_rate ?? 0).toFixed(2)),
          affiliateProductCount: d.units_sold ?? 0,
          estimatedMonthlyRevenueVnd: gmv,
          estimatedCommissionVnd: Math.round(gmv * 0.1),
          estimate: {
            isEstimate: true,
            updatedAt: now,
            source: this.name,
            disclaimer: `${DEFAULT_ESTIMATE_DISCLAIMER} Dữ liệu: TikToday.`,
          },
        },
        provider: this.name,
        requestId,
      };
    } catch (error) {
      // Fallback to global TikTok profile if creator has no VN commerce insights yet
      if (error instanceof DomainError && error.code === 'NOT_FOUND') {
        return this.fetchPublicTikTokProfile(username);
      }
      throw error;
    }
  }

  private async fetchPublicTikTokProfile(
    username: string,
  ): Promise<ProviderResult<NormalizedCreatorProfile>> {
    type RawCreatorProfile = {
      handle?: string;
      nickname?: string;
      bio?: string | null;
      avatar_url?: string | null;
      follower_count?: number;
      following_count?: number;
      heart_count?: number;
    };

    const { envelope, requestId } = await this.request<RawCreatorProfile>(
      `/creator/v1/creators/${encodeURIComponent(username)}/profile`,
    );
    const d = envelope.data;
    const now = new Date().toISOString();

    return {
      data: {
        username: normalizeUsername(d.handle ?? username),
        displayName: d.nickname || `@${username}`,
        avatarUrl:
          d.avatar_url ||
          `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(username)}`,
        bio: d.bio ?? '',
        category: 'TikTok Public',
        followers: d.follower_count ?? 0,
        followingCount: d.following_count ?? 0,
        totalLikes: d.heart_count ?? 0,
        avgViews30d: 0,
        engagementRate: 0,
        affiliateProductCount: 0,
        estimatedMonthlyRevenueVnd: 0,
        estimatedCommissionVnd: 0,
        estimate: {
          isEstimate: true,
          updatedAt: now,
          source: this.name,
          disclaimer: `${DEFAULT_ESTIMATE_DISCLAIMER} Dữ liệu: TikToday.`,
        },
      },
      provider: this.name,
      requestId,
    };
  }

  async healthCheck() {
    try {
      const { envelope, quotaRemaining, rateRemaining } = await this.request<{ status: string }>(
        '/health/v1/check',
      );
      return {
        ok: envelope.data?.status === 'ok',
        provider: this.name,
        detail: `TikToday OK · Quota còn lại: ${quotaRemaining ?? 'N/A'} · Rate limit còn: ${rateRemaining ?? 'N/A'}`,
      };
    } catch (error) {
      return {
        ok: false,
        provider: this.name,
        detail: error instanceof Error ? error.message : 'Health check failed',
      };
    }
  }
}
