export type UserPlan = 'free' | 'pro' | 'agency';

export type CreditTransactionType = 'TOPUP' | 'HOLD' | 'COMMIT' | 'REFUND';

export type DataProviderName = 'MOCK' | 'TIKTODAY' | 'YTDLP' | 'APIFY';

export type AnalysisJobStatus = 'PENDING' | 'RUNNING' | 'DONE' | 'FAILED';

export interface EstimateMetadata {
  isEstimate: true;
  updatedAt: string;
  source: DataProviderName;
  disclaimer: string;
}

export const DEFAULT_ESTIMATE_DISCLAIMER =
  'Số liệu doanh thu là ước tính tham khảo dựa trên dữ liệu công khai và mô hình phân tích.';

export interface User {
  id: string;
  email: string;
  googleId: string | null;
  plan: UserPlan;
  createdAt: string;
}

export interface ProductCategory {
  id: string;
  name: string;
}

export interface NormalizedProduct {
  productId: string;
  categoryId: string;
  categoryName: string;
  name: string;
  shopName: string;
  priceVnd: number;
  commissionRate: number;
  revenueEstimateVnd: number;
  salesCount: number;
  activeKocCount: number;
  estimate: EstimateMetadata;
}

export interface ProductSnapshotPoint {
  recordedDate: string;
  revenueEstimateVnd: number;
  salesCount: number;
}

export interface ProductKocSeller {
  username: string;
  displayName: string;
  followers: number;
  estimatedSalesCount: number;
  estimatedRevenueVnd: number;
}

export interface ProductDetail {
  product: NormalizedProduct;
  history: ProductSnapshotPoint[];
  topKocs: ProductKocSeller[];
}

export interface NormalizedCreatorProfile {
  username: string;
  displayName: string;
  avatarUrl: string;
  bio: string;
  category: string;
  followers: number;
  followingCount: number;
  totalLikes: number;
  avgViews30d: number;
  engagementRate: number;
  affiliateProductCount: number;
  estimatedMonthlyRevenueVnd: number;
  estimatedCommissionVnd: number;
  estimate: EstimateMetadata;
}

export interface CreatorSnapshotPoint {
  recordedDate: string;
  followers: number;
  revenueEstimateVnd: number;
}

export interface CreatorLookupResult {
  creator: NormalizedCreatorProfile;
  history: CreatorSnapshotPoint[];
  cacheStatus: 'CACHE_HIT' | 'DB_HIT' | 'PROVIDER_LIVE' | 'STALE_REVALIDATING';
}

export interface BookingPackage {
  name: string;
  deliverables: string;
  priceVnd: number;
}

export interface KocMediaKitPublic {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  bio: string;
  category: string;
  verified: boolean;
  followers: number;
  avgViews30d: number;
  engagementRate: number;
  /**
   * Privacy rule (Section 3.2 & Section 8):
   * Revenue estimate MUST remain null unless `verified === true`.
   */
  estimatedMonthlyRevenueVnd: number | null;
  packages: BookingPackage[];
  updatedAt: string;
  estimateDisclaimer: string;
}

export interface MediaKitClaimResult {
  username: string;
  verificationCode: string;
  instructions: string;
}

export interface CreditLedgerEntry {
  id: string;
  userId: string;
  delta: number;
  type: CreditTransactionType;
  idempotencyKey: string;
  refId: string | null;
  createdAt: string;
}

export interface CreditBalanceSummary {
  userId: string;
  availableCredits: number;
  heldCredits: number;
}

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'INSUFFICIENT_CREDITS'
  | 'IDEMPOTENCY_CONFLICT'
  | 'PROVIDER_UNAVAILABLE'
  | 'INTERNAL_ERROR';

export interface ApiSuccess<T> {
  ok: true;
  data: T;
}

export interface ApiFailure {
  ok: false;
  error: {
    code: ApiErrorCode;
    message: string;
    details?: unknown;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;
