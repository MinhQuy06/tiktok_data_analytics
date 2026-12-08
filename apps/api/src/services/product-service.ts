import { and, desc, eq } from 'drizzle-orm';
import {
  DEFAULT_ESTIMATE_DISCLAIMER,
  type NormalizedProduct,
  type ProductCategory,
  type ProductDetail,
  type ProductKocSeller,
} from '@tiktok-intel/shared';
import type { AppDb } from '../db/client';
import { creatorSnapshots, productSnapshots } from '../db/schema';
import { DomainError } from '../env';

const CATEGORY_LABELS: Record<string, string> = {
  '601450': 'Chăm sóc sắc đẹp & cá nhân',
  '600001': 'Đồ gia dụng',
  '601152': 'Trang phục nữ & đồ lót',
  '700437': 'Đồ ăn & đồ uống',
  '700645': 'Sức khoẻ',
  '601739': 'Điện thoại & đồ điện tử',
  'lam-dep': 'Làm đẹp & Chăm sóc da',
  'gia-dung': 'Gia dụng thông minh',
  'thoi-trang': 'Thời trang nữ & unisex',
  'thuc-pham': 'Thực phẩm & Đồ uống',
};

const PUBLIC_CATEGORIES: ProductCategory[] = [
  { id: '601450', name: 'Chăm sóc sắc đẹp & cá nhân' },
  { id: '600001', name: 'Đồ gia dụng' },
  { id: '601152', name: 'Trang phục nữ & đồ lót' },
  { id: '700437', name: 'Đồ ăn & đồ uống' },
  { id: '700645', name: 'Sức khoẻ' },
  { id: '601739', name: 'Điện thoại & đồ điện tử' },
];

export interface ProductFilterOptions {
  category?: string;
  sort?: 'revenue' | 'sales';
  limit?: number;
}

export class ProductService {
  constructor(private readonly db: AppDb) {}

  listCategories(): ProductCategory[] {
    return PUBLIC_CATEGORIES;
  }

  async getLatestDate(): Promise<string | null> {
    const [latest] = await this.db
      .select({ recordedDate: productSnapshots.recordedDate })
      .from(productSnapshots)
      .orderBy(desc(productSnapshots.recordedDate))
      .limit(1);

    return latest?.recordedDate ?? null;
  }

  async listTopProducts(options: ProductFilterOptions = {}): Promise<{
    recordedDate: string | null;
    items: NormalizedProduct[];
  }> {
    const latestDate = await this.getLatestDate();
    if (!latestDate) {
      return { recordedDate: null, items: [] };
    }

    const conditions = [eq(productSnapshots.recordedDate, latestDate)];
    if (options.category && options.category !== 'all') {
      conditions.push(eq(productSnapshots.categoryId, options.category));
    }

    const orderColumn =
      options.sort === 'sales' ? productSnapshots.salesCount : productSnapshots.revenueEstimate;

    const rows = await this.db
      .select()
      .from(productSnapshots)
      .where(and(...conditions))
      .orderBy(desc(orderColumn))
      .limit(options.limit ?? 20);

    const items: NormalizedProduct[] = rows.map((row) => ({
      productId: row.productId,
      categoryId: row.categoryId,
      categoryName: CATEGORY_LABELS[row.categoryId] ?? row.categoryId,
      name: row.productName || row.productId,
      shopName: row.shopName,
      priceVnd: row.priceVnd,
      commissionRate: row.commissionRate,
      revenueEstimateVnd: row.revenueEstimate,
      salesCount: row.salesCount,
      activeKocCount: 0,
      estimate: {
        isEstimate: true,
        updatedAt: `${row.recordedDate}T19:00:00.000Z`,
        source: 'TIKTODAY',
        disclaimer: DEFAULT_ESTIMATE_DISCLAIMER,
      },
    }));

    return { recordedDate: latestDate, items };
  }

  async getProductDetail(productId: string): Promise<ProductDetail> {
    const rows = await this.db
      .select()
      .from(productSnapshots)
      .where(eq(productSnapshots.productId, productId))
      .orderBy(desc(productSnapshots.recordedDate))
      .limit(30);

    const latest = rows[0];
    if (!latest) {
      throw new DomainError('NOT_FOUND', `Không tìm thấy sản phẩm ${productId}.`, 404);
    }

    // Fetch known KOCs from creator_snapshots as affiliate seller candidates for MVP
    const creators = await this.db
      .select()
      .from(creatorSnapshots)
      .orderBy(desc(creatorSnapshots.recordedDate), desc(creatorSnapshots.revenueEstimate))
      .limit(10);

    const seenCreators = new Set<string>();
    const topKocs: ProductKocSeller[] = [];
    for (const c of creators) {
      if (seenCreators.has(c.username)) continue;
      seenCreators.add(c.username);
      topKocs.push({
        username: c.username,
        displayName: `@${c.username}`,
        followers: c.followers,
        estimatedSalesCount: Math.max(10, Math.round(latest.salesCount * 0.08)),
        estimatedRevenueVnd: Math.round(latest.revenueEstimate * 0.08),
      });
      if (topKocs.length >= 5) break;
    }

    const product: NormalizedProduct = {
      productId: latest.productId,
      categoryId: latest.categoryId,
      categoryName: CATEGORY_LABELS[latest.categoryId] ?? latest.categoryId,
      name: latest.productName || latest.productId,
      shopName: latest.shopName,
      priceVnd: latest.priceVnd,
      commissionRate: latest.commissionRate,
      revenueEstimateVnd: latest.revenueEstimate,
      salesCount: latest.salesCount,
      activeKocCount: topKocs.length,
      estimate: {
        isEstimate: true,
        updatedAt: `${latest.recordedDate}T19:00:00.000Z`,
        source: 'TIKTODAY',
        disclaimer: DEFAULT_ESTIMATE_DISCLAIMER,
      },
    };

    const history = rows
      .map((r) => ({
        recordedDate: r.recordedDate,
        revenueEstimateVnd: r.revenueEstimate,
        salesCount: r.salesCount,
      }))
      .reverse();

    return { product, history, topKocs };
  }
}
