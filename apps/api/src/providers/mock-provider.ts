import {
  DEFAULT_ESTIMATE_DISCLAIMER,
  normalizeUsername,
  type NormalizedCreatorProfile,
  type NormalizedProduct,
} from '@tiktok-intel/shared';
import type { ProviderResult, TiktokDataProvider } from './types';

const MOCK_PRODUCTS: Omit<NormalizedProduct, 'estimate'>[] = [
  {
    productId: 'prod-101',
    categoryId: 'lam-dep',
    categoryName: 'Làm đẹp & Chăm sóc da',
    name: 'Serum Vitamin C 20% Sáng Da 30ml',
    shopName: 'Aura Lab Official',
    priceVnd: 249000,
    commissionRate: 0.15,
    revenueEstimateVnd: 715000000,
    salesCount: 2871,
    activeKocCount: 42,
  },
  {
    productId: 'prod-102',
    categoryId: 'lam-dep',
    categoryName: 'Làm đẹp & Chăm sóc da',
    name: 'Kem Chống Nắng Nâng Tông Kiềm Dầu 50g',
    shopName: 'Suncare VN',
    priceVnd: 189000,
    commissionRate: 0.18,
    revenueEstimateVnd: 472000000,
    salesCount: 2497,
    activeKocCount: 31,
  },
  {
    productId: 'prod-201',
    categoryId: 'gia-dung',
    categoryName: 'Gia dụng thông minh',
    name: 'Máy Hút Bụi Cầm Tay Không Dây Pro',
    shopName: 'HomeSmart Store',
    priceVnd: 590000,
    commissionRate: 0.12,
    revenueEstimateVnd: 565000000,
    salesCount: 957,
    activeKocCount: 19,
  },
  {
    productId: 'prod-301',
    categoryId: 'thoi-trang',
    categoryName: 'Thời trang nữ & unisex',
    name: 'Áo Khoác Gió Chống UV Form Rộng',
    shopName: 'LocalBasic Studio',
    priceVnd: 279000,
    commissionRate: 0.14,
    revenueEstimateVnd: 398000000,
    salesCount: 1426,
    activeKocCount: 27,
  },
];

const MOCK_CREATORS: Record<string, Omit<NormalizedCreatorProfile, 'estimate'>> = {
  'linhbeauty.vn': {
    username: 'linhbeauty.vn',
    displayName: 'Linh Nguyen Beauty',
    avatarUrl: 'https://api.dicebear.com/9.x/initials/svg?seed=LinhBeauty',
    bio: 'Review mỹ phẩm & skincare thật tâm. Booking: linh@example.vn',
    category: 'Làm đẹp',
    followers: 248500,
    followingCount: 185,
    totalLikes: 4210000,
    avgViews30d: 71200,
    engagementRate: 6.6,
    affiliateProductCount: 34,
    estimatedMonthlyRevenueVnd: 194000000,
    estimatedCommissionVnd: 29100000,
  },
  minhgiadung: {
    username: 'minhgiadung',
    displayName: 'Minh Review Gia Dụng',
    avatarUrl: 'https://api.dicebear.com/9.x/initials/svg?seed=MinhGiaDung',
    bio: 'Đồ gia dụng thông minh giá sinh viên.',
    category: 'Gia dụng',
    followers: 112000,
    followingCount: 96,
    totalLikes: 1380000,
    avgViews30d: 42000,
    engagementRate: 5.1,
    affiliateProductCount: 21,
    estimatedMonthlyRevenueVnd: 92000000,
    estimatedCommissionVnd: 11040000,
  },
};

function deterministicHash(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export class MockTiktokDataProvider implements TiktokDataProvider {
  readonly name = 'MOCK' as const;

  async getTopProducts(
    categoryId: string,
    limit: number,
  ): Promise<ProviderResult<NormalizedProduct[]>> {
    const now = new Date().toISOString();
    const filtered =
      categoryId === 'all'
        ? MOCK_PRODUCTS
        : MOCK_PRODUCTS.filter((p) => p.categoryId === categoryId);

    const data = filtered.slice(0, limit).map((product) => ({
      ...product,
      estimate: {
        isEstimate: true as const,
        updatedAt: now,
        source: this.name,
        disclaimer: DEFAULT_ESTIMATE_DISCLAIMER,
      },
    }));

    return {
      data,
      provider: this.name,
      requestId: `mock-products-${categoryId}-${Date.now()}`,
    };
  }

  async getCreatorProfile(
    rawUsername: string,
  ): Promise<ProviderResult<NormalizedCreatorProfile>> {
    const username = normalizeUsername(rawUsername);
    const now = new Date().toISOString();
    const preset = MOCK_CREATORS[username];

    if (preset) {
      return {
        data: {
          ...preset,
          estimate: {
            isEstimate: true,
            updatedAt: now,
            source: this.name,
            disclaimer: DEFAULT_ESTIMATE_DISCLAIMER,
          },
        },
        provider: this.name,
        requestId: `mock-creator-${username}-${Date.now()}`,
      };
    }

    const seed = deterministicHash(username);
    const followers = 25000 + (seed % 180000);
    const monthlyRevenue = 25000000 + (seed % 160) * 1000000;

    return {
      data: {
        username,
        displayName: `@${username} (Demo)`,
        avatarUrl: `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(username)}`,
        bio: 'Hồ sơ mô phỏng phục vụ phát triển trước khi gắn TikToday API thật.',
        category: 'Tổng hợp',
        followers,
        followingCount: 120,
        totalLikes: followers * 14,
        avgViews30d: Math.round(followers * 0.28),
        engagementRate: Number((3.2 + (seed % 45) / 10).toFixed(1)),
        affiliateProductCount: 8 + (seed % 25),
        estimatedMonthlyRevenueVnd: monthlyRevenue,
        estimatedCommissionVnd: Math.round(monthlyRevenue * 0.14),
        estimate: {
          isEstimate: true,
          updatedAt: now,
          source: this.name,
          disclaimer: DEFAULT_ESTIMATE_DISCLAIMER,
        },
      },
      provider: this.name,
      requestId: `mock-creator-${username}-${Date.now()}`,
    };
  }

  async healthCheck() {
    return {
      ok: true,
      provider: this.name,
      detail: 'Mock provider active (no external API key configured).',
    };
  }
}
